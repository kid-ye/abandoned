# AWS launch setup

The app supports an inexpensive AWS setup without changing its UI: Amplify Hosting runs the Next.js app, and a private S3 bucket behind CloudFront serves the generated `/data/` directory. This keeps the large PMTiles archive away from the app server.

## Static data

1. Create a private S3 bucket and a CloudFront distribution with Origin Access Control. Do not make the bucket public.
2. Upload `web/public/data/` so objects are under the `data/` prefix. For example, `aws s3 sync web/public/data s3://YOUR_BUCKET/data --delete` after reviewing the target bucket. Use a dedicated bucket for this data if using `--delete`.
3. Configure the CloudFront response headers policy to allow `Access-Control-Allow-Origin` from the Amplify app domain and `GET, HEAD`. PMTiles uses byte range requests; verify the distribution returns `206 Partial Content` and `Content-Range` for a `Range` request to `/data/places.pmtiles`.
4. Set `NEXT_PUBLIC_DATA_CDN_ORIGIN=https://YOUR_DISTRIBUTION.cloudfront.net` in Amplify build environment variables, then rebuild the app. Leave it unset for local development.
5. Publish data before deploying the matching app build. `meta.json` identifies the data version used by the client. Invalidate `/data/meta.json` after an upload; other data URLs include the build version query.

## Live search and routing

The current proxy speaks Photon, Nominatim, and OSRM compatible APIs. Set `GEOCODER_URL`, `NOMINATIM_URL`, and `ROUTER_URL` to production providers that explicitly allow your traffic, or compatible services you host. Set `REQUIRE_PRIVATE_GEO_SERVICES=1` in production so an unset URL fails clearly instead of silently using shared public servers. Provider URLs are server environment variables and are not exposed to the browser.

Amazon Location Service offers Places and Routes APIs, but their request and response formats differ from these three APIs. An AWS Location adapter is still needed before those services can replace the current ones. Do not set the above URLs to AWS Location endpoints directly.

## Launch checks

- Confirm a place page loads with the CloudFront `/data/` requests, including PMTiles range responses.
- Search an area and obtain directions using the configured production providers.
- Test the deployed origin's Share link and QR code on a phone.
- Watch CloudFront, Amplify, and provider usage against your student credit balance; credits and eligibility vary by account.
