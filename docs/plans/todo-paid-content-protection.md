# TODO: protect premium content when a paid plan ships

**Status:** open, not started. Nothing here is implemented.
**Owner:** whoever ships the paid plan (content + backend).
**Recorded:** 2026-12-05, at the time the free mobile content was first uploaded to CloudFront.

## Why this file exists

The mobile content on CloudFront is **public on purpose**. As of the first upload:

- The S3 bucket `gyanmarg-prod` is private. All four public-access blocks are on.
- The bucket policy allows only `cloudfront.amazonaws.com` for distribution `E1XLQPBNNEVOB8` (OAC `EHZKRY0RT1WR3`). Direct S3 URLs are denied.
- The distribution has **no trusted key groups and no trusted signers**. It does not require a signature or token, so anyone with a URL can fetch the file.
- Module ids and image keys are compiled into the app binary, so the URL set is enumerable.

That is fine today because every lesson already ships in the public web bundle and every image is already a public URL. The mobile export repackages public content, it does not reveal anything new.

It stops being fine the moment any lesson is sold. A paid lesson on this path is free to anyone who guesses the URL.

## Rule to follow

**Never put paid content on the public content path.**

Free content keeps using `mobile-content/v1/` and `mobile-assets/images/`. Paid content must live somewhere else and must be served only after an entitlement check.

## Work required before the first paid lesson

1. **Separate prefix and separate distribution behavior.**
   Use a distinct path, for example `mobile-content/premium/` or a second distribution, so the public and paid content can have different cache and auth policies. Do not mix them in one folder.

2. **Add a CloudFront trusted key group (signed URLs) or trusted signers.**
   - Create a CloudFront public/private key pair.
   - Attach the public key to the distribution as a trusted key group.
   - Keep the private key in AWS Secrets Manager, never in the repo or the app.
   - Signing happens in a small backend endpoint (Lambda or API route), after the server confirms the user's entitlement.

3. **Issue short-lived signed URLs.**
   TTL of minutes, not days. The app asks the backend for a signed URL at download time, then caches the downloaded JSON and images locally.

4. **Decide the offline policy explicitly.**
   A signed URL protects the download, not the file already on disk. Either:
   - allow downloaded premium modules to stay readable while the local entitlement is valid, storing an expiry alongside the cache record, or
   - re-check entitlement on app open and drop the cache when it lapses.
   Pick one and write it down. Do not leave it accidental.

5. **Never ship a shared secret in the app.**
   A key or HMAC secret inside the binary is extractable, so it only raises effort and gives false confidence. A CloudFront Function with a static token is a speed bump, not access control.

6. **Gate the UI as well as the network.**
   The reader already routes through `getModule()` in `mobile/src/services/content/contentLoader.ts`. Premium gating belongs there plus in `mobile/app/lesson/[id].tsx`, so a locked module never even requests its payload.

7. **Keep premium ids out of the bundled catalog.**
   `mobile/src/services/content/generated/catalog.json` is compiled into the app. Premium modules should be listed from an authenticated endpoint, not from the bundled catalog, or the ids leak by design.

8. **Plan revocation.**
   Key rotation and a way to invalidate a user's access matter more than the signing scheme. Document both.

## Files that will need to change

| File | Change |
|---|---|
| `mobile/src/services/content/contentLoader.ts` | Premium fetch path, signed URL request, entitlement expiry in cache record |
| `mobile/src/services/content/types.ts` | Add entitlement/expiry fields to cached records |
| `mobile/app/lesson/[id].tsx` | Locked state, paywall entry point |
| `scripts/export-mobile-content.mjs` | Emit premium payloads to a separate prefix, never into the bundled catalog |
| `scripts/upload-mobile-content.mjs` | Separate, approval-gated sync for the premium prefix |
| CloudFront distribution `E1XLQPBNNEVOB8` | Trusted key group, and a behavior for the premium path |

## Do not do this

- Do not add `--delete` to the upload scripts to "clean up" a prefix.
- Do not reuse the public path for premium content and hide it with a client-side flag.
- Do not put the signing private key anywhere the app can reach.
