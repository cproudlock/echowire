// SPDX-License-Identifier: AGPL-3.0-or-later

pub const AV1_DD_TEMPLATES_MAX: usize = 64;
pub const AV1_DD_FRAME_FDIFFS_MAX: usize = 8;
pub const AV1_DD_DECODE_TARGETS_MAX: usize = 32;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
struct ReadTemplate {
    temporal_id: u8,
    fdiff_len: u8,
    fdiffs: [u16; AV1_DD_FRAME_FDIFFS_MAX],
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Av1DependencyStructure {
    template_id_offset: u8,
    decode_targets: u8,
    chains: u8,
    template_len: u8,
    templates: [ReadTemplate; AV1_DD_TEMPLATES_MAX],
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Av1FrameDescriptor {
    pub start_of_frame: bool,
    pub end_of_frame: bool,
    pub frame_number: u16,
    pub temporal_id: u8,
    pub structure_attached: bool,
    fdiff_len: u8,
    fdiffs: [u16; AV1_DD_FRAME_FDIFFS_MAX],
}

impl Av1FrameDescriptor {
    pub fn frame_diffs(&self) -> &[u16] {
        &self.fdiffs[..usize::from(self.fdiff_len)]
    }
}

struct BitReader<'a> {
    bytes: &'a [u8],
    offset: usize,
}

impl BitReader<'_> {
    fn bits(&mut self, count: u32) -> Option<u32> {
        assert!(count <= 32);
        let end = self.offset.checked_add(count as usize)?;
        if end > self.bytes.len() * 8 {
            return None;
        }
        let mut value = 0u32;
        for _ in 0..count {
            let byte = self.bytes[self.offset / 8];
            let bit = (byte >> (7 - self.offset % 8)) & 1;
            self.offset += 1;
            value = (value << 1) | u32::from(bit);
        }
        Some(value)
    }

    // Echowire: for fields that can be wider than `bits` returns.
    fn skip(&mut self, count: u32) -> Option<()> {
        let end = self.offset.checked_add(count as usize)?;
        if end > self.bytes.len() * 8 {
            return None;
        }
        self.offset = end;
        Some(())
    }

    fn flag(&mut self) -> Option<bool> {
        self.bits(1).map(|bit| bit == 1)
    }

    fn ns(&mut self, n: u32) -> Option<u32> {
        if n <= 1 {
            return Some(0);
        }
        let width = 32 - n.leading_zeros();
        let minimum = (1u32 << width) - n;
        let value = self.bits(width - 1)?;
        if value < minimum {
            return Some(value);
        }
        let extra = self.bits(1)?;
        Some((value << 1) - minimum + extra)
    }
}

const NEXT_LAYER_SAME: u32 = 0;
const NEXT_LAYER_TEMPORAL: u32 = 1;
const NEXT_LAYER_SPATIAL: u32 = 2;
const NEXT_LAYER_END: u32 = 3;

fn read_structure(reader: &mut BitReader<'_>) -> Option<Av1DependencyStructure> {
    let template_id_offset = reader.bits(6)? as u8;
    let decode_targets = reader.bits(5)? as u8 + 1;
    let mut templates = [ReadTemplate::default(); AV1_DD_TEMPLATES_MAX];
    let mut template_len = 0usize;
    let mut temporal_id = 0u8;
    loop {
        if template_len == AV1_DD_TEMPLATES_MAX {
            return None;
        }
        templates[template_len].temporal_id = temporal_id;
        template_len += 1;
        match reader.bits(2)? {
            NEXT_LAYER_SAME => {}
            NEXT_LAYER_TEMPORAL => temporal_id = temporal_id.checked_add(1)?,
            NEXT_LAYER_SPATIAL => temporal_id = 0,
            NEXT_LAYER_END => break,
            _ => unreachable!("two bits encode four values"),
        }
    }
    for _ in 0..template_len * usize::from(decode_targets) {
        reader.bits(2)?;
    }
    for template in templates.iter_mut().take(template_len) {
        while reader.flag()? {
            let fdiff = reader.bits(4)? as u16 + 1;
            let index = usize::from(template.fdiff_len);
            if index == AV1_DD_FRAME_FDIFFS_MAX {
                return None;
            }
            template.fdiffs[index] = fdiff;
            template.fdiff_len += 1;
        }
    }
    let chains = reader.ns(u32::from(decode_targets) + 1)? as u8;
    if chains > 0 {
        for _ in 0..decode_targets {
            reader.ns(u32::from(chains))?;
        }
        for _ in 0..template_len * usize::from(chains) {
            reader.bits(4)?;
        }
    }
    if reader.flag()? {
        return None;
    }
    Some(Av1DependencyStructure {
        template_id_offset,
        decode_targets,
        chains,
        template_len: template_len as u8,
        templates,
    })
}

pub fn read_av1_dependency_descriptor(
    value: &[u8],
    known: Option<&Av1DependencyStructure>,
) -> Option<(Av1FrameDescriptor, Option<Av1DependencyStructure>)> {
    let mut reader = BitReader {
        bytes: value,
        offset: 0,
    };
    let start_of_frame = reader.flag()?;
    let end_of_frame = reader.flag()?;
    let template_id = reader.bits(6)? as u8;
    let frame_number = reader.bits(16)? as u16;
    let mut attached = None;
    let mut custom_dtis = false;
    let mut custom_fdiffs = false;
    let mut custom_chains = false;
    if value.len() > 3 {
        let structure_present = reader.flag()?;
        let active_targets_present = reader.flag()?;
        custom_dtis = reader.flag()?;
        custom_fdiffs = reader.flag()?;
        custom_chains = reader.flag()?;
        if structure_present {
            attached = Some(read_structure(&mut reader)?);
        }
        let targets = attached.as_ref().or(known)?.decode_targets;
        if active_targets_present {
            reader.bits(u32::from(targets))?;
        }
    }
    let structure = attached.as_ref().or(known)?;
    let index = (usize::from(template_id) + 64 - usize::from(structure.template_id_offset)) % 64;
    if index >= usize::from(structure.template_len) {
        return None;
    }
    let template = structure.templates[index];
    if custom_dtis {
        reader.skip(u32::from(structure.decode_targets) * 2)?;
    }
    let mut descriptor = Av1FrameDescriptor {
        start_of_frame,
        end_of_frame,
        frame_number,
        temporal_id: template.temporal_id,
        structure_attached: attached.is_some(),
        fdiff_len: template.fdiff_len,
        fdiffs: template.fdiffs,
    };
    if custom_fdiffs {
        descriptor.fdiff_len = 0;
        loop {
            let size = reader.bits(2)?;
            if size == 0 {
                break;
            }
            let index = usize::from(descriptor.fdiff_len);
            if index == AV1_DD_FRAME_FDIFFS_MAX {
                return None;
            }
            descriptor.fdiffs[index] = reader.bits(4 * size)? as u16 + 1;
            descriptor.fdiff_len += 1;
        }
    }
    if custom_chains {
        reader.skip(8 * u32::from(structure.chains))?;
    }
    Some((descriptor, attached))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Default)]
    struct Bits {
        bytes: Vec<u8>,
        len: usize,
    }

    impl Bits {
        fn push(&mut self, width: usize, value: u64) -> &mut Self {
            for shift in (0..width).rev() {
                if self.len.is_multiple_of(8) {
                    self.bytes.push(0);
                }
                let bit = ((value >> shift) & 1) as u8;
                self.bytes[self.len / 8] |= bit << (7 - self.len % 8);
                self.len += 1;
            }
            self
        }
    }

    fn header_with_structure(custom_dtis: bool, custom_chains: bool) -> Bits {
        let mut bits = Bits::default();
        bits.push(2, 0b11).push(6, 0).push(16, 7);
        bits.push(2, 0b10);
        bits.push(1, u64::from(custom_dtis)).push(1, 0);
        bits.push(1, u64::from(custom_chains));
        bits
    }

    #[test]
    fn reads_custom_dtis_wider_than_32_bits() {
        let mut bits = header_with_structure(true, false);
        bits.push(6, 0).push(5, 16);
        bits.push(2, NEXT_LAYER_END.into());
        bits.push(34, 0);
        bits.push(1, 0);
        bits.push(4, 0);
        bits.push(1, 0);
        bits.push(34, 0);
        let (descriptor, attached) =
            read_av1_dependency_descriptor(&bits.bytes, None).expect("complete descriptor");
        assert_eq!(descriptor.frame_number, 7);
        assert_eq!(attached.expect("structure").decode_targets, 17);
        assert!(read_av1_dependency_descriptor(&bits.bytes[..11], None).is_none());
    }

    #[test]
    fn reads_custom_chains_wider_than_32_bits() {
        let mut bits = header_with_structure(false, true);
        bits.push(6, 0).push(5, 4);
        bits.push(2, NEXT_LAYER_END.into());
        bits.push(10, 0);
        bits.push(1, 0);
        bits.push(2, 0b11).push(1, 1);
        for _ in 0..5 {
            bits.push(2, 0);
        }
        bits.push(20, 0);
        bits.push(1, 0);
        bits.push(40, 0);
        let (_, attached) =
            read_av1_dependency_descriptor(&bits.bytes, None).expect("complete descriptor");
        assert_eq!(attached.expect("structure").chains, 5);
        assert!(read_av1_dependency_descriptor(&bits.bytes[..12], None).is_none());
    }
}
