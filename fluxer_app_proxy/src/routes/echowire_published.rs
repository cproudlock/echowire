// SPDX-License-Identifier: AGPL-3.0-or-later

use axum::{
    http::{StatusCode, header},
    response::{IntoResponse, Response},
};

// Echowire: two URLs the old front proxy served from a stale checkout of the
// app. They must keep working once that proxy is gone.

// The "Echowire Releases" OpenPGP public key (releases@echowire.org,
// fingerprint CFE4 1D9A 40A9 7F70 1334 1135 2025 06F9 D549 F87E). Served
// byte for byte as it was published, for anyone verifying release signatures.
const RELEASE_SIGNING_KEY: &str = include_str!("echowire-signing-key.asc");

pub async fn release_signing_key() -> Response {
    (
        [
            (header::CONTENT_TYPE, "text/plain; charset=utf-8"),
            (header::CACHE_CONTROL, "public, max-age=3600"),
        ],
        RELEASE_SIGNING_KEY,
    )
        .into_response()
}

// The default link-preview image moved under /web/. Old links and cached
// previews still point at the root path, so send them to the current image.
pub async fn og_image_default() -> Response {
    (
        StatusCode::MOVED_PERMANENTLY,
        [
            (header::LOCATION, "/web/og-image-default.png"),
            (header::CACHE_CONTROL, "public, max-age=86400"),
        ],
    )
        .into_response()
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::to_bytes;

    #[tokio::test]
    async fn release_signing_key_serves_the_published_armoured_key() {
        let response = release_signing_key().await;

        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(
            response.headers().get(header::CONTENT_TYPE).unwrap(),
            "text/plain; charset=utf-8"
        );
        let body = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        let text = std::str::from_utf8(&body).unwrap();
        assert!(text.starts_with("-----BEGIN PGP PUBLIC KEY BLOCK-----\n"));
        assert!(text.ends_with("-----END PGP PUBLIC KEY BLOCK-----\n"));
        assert_eq!(body.len(), 916);
    }

    #[tokio::test]
    async fn og_image_default_redirects_to_the_web_copy() {
        let response = og_image_default().await;

        assert_eq!(response.status(), StatusCode::MOVED_PERMANENTLY);
        assert_eq!(
            response.headers().get(header::LOCATION).unwrap(),
            "/web/og-image-default.png"
        );
    }
}
