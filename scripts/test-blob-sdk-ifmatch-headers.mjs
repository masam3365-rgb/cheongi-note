/**
 * ifMatch → SDK put 옵션 전달 회귀 + @vercel/blob 헤더 맵 계약 확인.
 * 실제 Blob·네트워크·비밀값에 접근하지 않음.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildBlobPutSdkOptions,
  describeEtag,
  resolveDocPutMode,
} from "../server/jsonBlobStore.mjs";

const sampleEtag = '"abc123etag"';
const withMatch = buildBlobPutSdkOptions({ ifMatch: sampleEtag, createOnly: false });
assert.equal(withMatch.sdkPut.ifMatch, sampleEtag, "ifMatch must pass through unchanged");
assert.equal(withMatch.sdkPut.allowOverwrite, true);
assert.equal(withMatch.sdkPut.addRandomSuffix, false);

const createOnly = buildBlobPutSdkOptions({ ifMatch: null, createOnly: true });
assert.equal(createOnly.sdkPut.ifMatch, undefined);
assert.equal(createOnly.sdkPut.allowOverwrite, false);

const mode = resolveDocPutMode({ etag: sampleEtag, expectedRevision: 2 });
assert.equal(mode.ifMatch, sampleEtag);
assert.equal(resolveDocPutMode({ etag: null, expectedRevision: 0 }).createOnly, true);
assert.equal(resolveDocPutMode({ etag: null, expectedRevision: 4 }).reject, true);

assert.deepEqual(describeEtag(sampleEtag), {
  present: true,
  length: sampleEtag.length,
  quoted: true,
  weak: false,
});
assert.equal(describeEtag('W/"x"').weak, true);
assert.equal(describeEtag(null).present, false);

// SDK 소스 계약: ifMatch → x-if-match (버전 고정 2.9.x)
const sdkChunk = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../node_modules/@vercel/blob/dist/chunk-VIBDXTF6.js",
);
const src = await readFile(sdkChunk, "utf8");
assert.equal(src.includes('ifMatch: "x-if-match"'), true);
assert.equal(src.includes("headers[putOptionHeaderMap.ifMatch] = options.ifMatch"), true);

console.log(
  JSON.stringify({
    ok: true,
    headerPassThrough: true,
    ifMatchEqualsInput: true,
    allowOverwriteWithIfMatch: true,
    sdkMapsIfMatchToXIfMatch: true,
  }),
);
