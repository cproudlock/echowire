// SPDX-License-Identifier: AGPL-3.0-or-later

import fluxer_gateway/core/session.{type SessionRef}
import fluxer_gateway/voice/guild_state
import fluxer_gateway/voice/rpc as voice_rpc
import gleam/dynamic.{type Dynamic}
import gleam/json
import gleam/list
import gleam/option.{type Option, None, Some}
import support/voice_api as api
import support/voice_guild as g
import support/voice_ids

const ok = "{\"success\":true}"

fn server_updates(host: g.Host, ref: SessionRef) -> List(Dynamic) {
  g.sent_to(g.effects(host), ref, "VOICE_SERVER_UPDATE")
}

fn await_server_update(host: g.Host, ref: SessionRef, count: Int) -> Dynamic {
  let assert True =
    api.eventually(fn() { list.length(server_updates(host, ref)) >= count })
  let assert Ok(last) = list.last(server_updates(host, ref))
  last
}

fn latest_nonce(stub: api.Api) -> Option(String) {
  let assert Ok(call) = list.last(api.calls_of(stub, "voice_get_token"))
  api.field(call, "token_nonce")
}

fn joined(stub: api.Api, host: g.Host, ref: SessionRef) -> String {
  g.client(host, ref, g.join(10))
  let update = await_server_update(host, ref, 1)
  let assert Some(conn) = g.text_of(update, "connection_id")
  assert g.confirm(host, conn, latest_nonce(stub)) == ok
  conn
}

fn evicted_from(stub: api.Api, conn: String, channel: String) -> Bool {
  api.calls_of(stub, "voice_force_disconnect_participant")
  |> list.any(fn(call) {
    api.field(call, "connection_id") == Some(conn)
    && api.field(call, "channel_id") == Some(channel)
  })
}

fn scenario(body: fn(api.Api, g.Host) -> Nil) -> Nil {
  let stub = api.start()
  let host = g.start(g.world())
  body(stub, host)
  g.stop(host)
  api.stop(stub)
}

fn move(host: g.Host, channel: Option(Int)) -> Nil {
  assert g.rpc_text(
      host,
      guild_state.MoveMember(
        g.user_id(1),
        g.user_id(2),
        option.map(channel, g.channel_id),
        None,
      ),
    )
    == ok
}

pub fn client_move_evicts_from_the_old_room_test() {
  use stub, host <- scenario
  let s1 = g.session(1)
  let conn = joined(stub, host, s1)
  g.client(host, s1, g.update(Some(20), Some(conn), []))
  let _ = await_server_update(host, s1, 2)
  assert api.eventually(fn() { evicted_from(stub, conn, "10") })
  assert !evicted_from(stub, conn, "20")
}

pub fn moderator_move_evicts_from_the_old_room_test() {
  use stub, host <- scenario
  let s1 = g.session(1)
  let conn = joined(stub, host, s1)
  move(host, Some(20))
  let _ = await_server_update(host, s1, 2)
  assert g.confirm(host, conn, latest_nonce(stub)) == ok
  assert api.eventually(fn() { evicted_from(stub, conn, "10") })
  assert !evicted_from(stub, conn, "20")
}

pub fn moderator_disconnect_evicts_from_the_room_test() {
  use stub, host <- scenario
  let conn = joined(stub, host, g.session(1))
  move(host, None)
  assert g.states(host) == []
  assert api.eventually(fn() { evicted_from(stub, conn, "10") })
}

fn mute_calls(stub: api.Api) -> Int {
  api.calls_of(stub, "voice_update_participant")
  |> list.filter(fn(call) { api.bool_field(call, "mute") == Some(True) })
  |> list.length
}

pub fn repeat_confirm_reapplies_server_mute_test() {
  use stub, host <- scenario
  let conn = joined(stub, host, g.session(1))
  let nonce = latest_nonce(stub)
  assert g.rpc_text(host, guild_state.MemberVoice(g.user_id(1), True, False))
    == ok
  assert api.eventually(fn() { mute_calls(stub) >= 1 })
  api.settle()
  let before = mute_calls(stub)
  assert g.confirm(host, conn, nonce) == ok
  assert api.eventually(fn() { mute_calls(stub) > before })
}

pub fn confirm_for_another_channel_is_refused_test() {
  use stub, host <- scenario
  let conn = joined(stub, host, g.session(1))
  let nonce = latest_nonce(stub)
  let confirm_in = fn(channel) {
    let assert Ok(reply) =
      voice_rpc.confirm_in_channel(
        g.rpc(host, _),
        Some(voice_ids.conn(conn)),
        nonce,
        g.channel_id(channel),
      )
    json.to_string(reply)
  }
  assert confirm_in(10) == ok
  assert confirm_in(20) != ok
}
