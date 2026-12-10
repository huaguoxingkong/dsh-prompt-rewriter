#!/usr/bin/env node
// Post-release three-way check: the same docs must be visible on npm (inside the
// tarball), on GitHub's default branch, and in the release asset. The 1.8.3 cycle
// shipped a release with no zip and a README whose image names had moved; the
// package gate cannot see either, so run this after every publish:
//   node scripts/check-sync.mjs --token $GH_TOKEN [--proxy http://127.0.0.1:7897]
// Add --proxy when release-asset downloads time out: api.github.com may answer
// directly while the release CDN does not.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { compareZipMembers, describeZipDiff } from './zip-members.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '..');
const arg = (name, fallback) => {
	const i = process.argv.indexOf('--' + name);
	return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const pkg = JSON.parse(fs.readFileSync(path.join(BUNDLE, 'package.json'), 'utf8'));
const VERSION = arg('version', pkg.version);
const REPO = arg('repo', 'huaguoxingkong/dsh-prompt-rewriter');
const REF = arg('ref', 'main');
const REGISTRY = arg('registry', 'https://registry.npmjs.org');
const TOKEN = arg('token', process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '');
const DOCS = ['README.md', 'README.en.md', 'CHANGELOG.md', 'screenshots.json'];
// Release assets live on a different host than the API; route them through curl
// when a proxy is supplied, since node's fetch ignores HTTPS_PROXY.
const PROXY = arg('proxy', process.env.HTTPS_PROXY || process.env.https_proxy || '');

let failures = 0;
const check = (name, ok, detail) => {
	console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  — ' + detail : ''));
	if (!ok) failures += 1;
};
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchBuf(url, headers, tries) {
	const n = tries || 3;
	for (let i = 0; i < n; i++) {
		try {
			const res = await fetch(url, { headers: headers || {}, redirect: 'follow' });
			if (res.status === 200) return Buffer.from(await res.arrayBuffer());
			if (i === n - 1) return { status: res.status };
		} catch (err) {
			if (i === n - 1) return { error: (err.cause && err.cause.code) || err.message };
		}
		await sleep(600);
	}
}
function curlToBuffer(url) {
	const out = path.join(os.tmpdir(), 'dsh-sync-' + crypto.randomBytes(6).toString('hex'));
	try {
		execFileSync('curl', ['-sSL', '--max-time', '180', '-x', PROXY, '-o', out, url], { stdio: 'pipe' });
		return fs.readFileSync(out);
	} catch (err) {
		return { error: 'curl ' + String(err.status ?? 'failed') };
	} finally {
		fs.rmSync(out, { force: true });
	}
}
const fetchAsset = async (url) => (PROXY ? curlToBuffer(url) : fetchBuf(url, { 'User-Agent': 'dsh-check-sync', Accept: 'application/octet-stream' }, 4));
const ghRaw = () => Object.assign({ Accept: 'application/vnd.github.raw', 'User-Agent': 'dsh-check-sync' }, TOKEN ? { Authorization: 'Bearer ' + TOKEN } : {});
const ghJson = () => Object.assign({ Accept: 'application/vnd.github+json', 'User-Agent': 'dsh-check-sync' }, TOKEN ? { Authorization: 'Bearer ' + TOKEN } : {});
const ghApi = (p) => 'https://api.github.com/repos/' + REPO + '/' + p;

async function packedDocs() {
	const pack = await (await fetch(REGISTRY + '/' + pkg.name)).json();
	check('registry latest is the version under check', pack['dist-tags'] && pack['dist-tags'].latest === VERSION, (pack['dist-tags'] || {}).latest + ' vs ' + VERSION);
	const dist = pack.versions && pack.versions[VERSION] ? pack.versions[VERSION].dist : null;
	check('version exists on the registry', Boolean(dist), VERSION);
	if (!dist) return null;
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-sync-'));
	const tgz = path.join(tmp, 'pkg.tgz');
	const buf = await fetchBuf(dist.tarball);
	if (!Buffer.isBuffer(buf)) { check('tarball downloads', false, JSON.stringify(buf)); return null; }
	fs.writeFileSync(tgz, buf);
	check('tarball sha1 matches the registry record', crypto.createHash('sha1').update(buf).digest('hex') === dist.shasum, dist.shasum.slice(0, 12));
	const out = {};
	for (const f of DOCS) out[f] = execFileSync('tar', ['-xzOf', tgz, 'package/' + f], { maxBuffer: 1 << 26 });
	fs.rmSync(tmp, { recursive: true, force: true });
	return out;
}

const main = async () => {
	const packed = await packedDocs();
	for (const f of DOCS) {
		const local = fs.readFileSync(path.join(BUNDLE, f));
		if (packed) check(f + ': npm package == working tree', sha(packed[f]) === sha(local), sha(local));
		const remote = await fetchBuf(ghApi('contents/' + f + '?ref=' + REF), ghRaw());
		check(f + ': GitHub ' + REF + ' == working tree', Buffer.isBuffer(remote) && sha(remote) === sha(local), Buffer.isBuffer(remote) ? sha(remote) : JSON.stringify(remote));
	}

	const text = fs.readFileSync(path.join(BUNDLE, 'README.md'), 'utf8') + fs.readFileSync(path.join(BUNDLE, 'README.en.md'), 'utf8');
	const refs = [...new Set([...text.matchAll(/docs\/images\/([A-Za-z0-9._-]+\.(?:png|gif|jpe?g|webp|svg))/g)].map((m) => m[1]))];
	let cdnOk = 0;
	let repoOk = 0;
	for (const name of refs) {
		if (Buffer.isBuffer(await fetchBuf('https://cdn.jsdelivr.net/npm/' + pkg.name + '/docs/images/' + name))) cdnOk += 1;
		if (Buffer.isBuffer(await fetchBuf(ghApi('contents/docs/images/' + name + '?ref=' + REF), ghRaw()))) repoOk += 1;
	}
	check('README images load from the package CDN', cdnOk === refs.length, cdnOk + '/' + refs.length);
	check('README images exist on the default branch', repoOk === refs.length, repoOk + '/' + refs.length);

	const tag = 'v' + VERSION;
	const relRes = await fetch(ghApi('releases/tags/' + tag), { headers: ghJson() });
	const release = relRes.status === 200 ? await relRes.json() : null;
	check('release ' + tag + ' exists', Boolean(release), relRes.status === 200 ? 'found' : 'HTTP ' + relRes.status);
	if (release) {
		const zipName = pkg.name + '-' + VERSION + '.zip';
		const asset = (release.assets || []).find((a) => a.name === zipName);
		check('release ' + tag + ' carries ' + zipName, Boolean(asset), asset ? asset.size + ' B' : 'missing');
		const localZip = path.join(BUNDLE, 'dist', zipName);
		// A missing local zip used to skip the comparison and still print
		// ALL SYNC CHECKS PASSED — a green light for an asset nobody checked. Now an
		// absent side is its own failure, and only a real comparison can pass.
		if (!asset) {
			check('release zip == local zip', false, 'the release carries no ' + zipName + ', expected at ' + localZip);
		} else if (!fs.existsSync(localZip)) {
			check('release zip == local zip', false, 'local ' + localZip + ' is missing, cannot compare with the release asset');
		} else {
			const dl = await fetchAsset(asset.browser_download_url);
			// A flaky download and a real mismatch must not look alike: report the reason.
			if (!Buffer.isBuffer(dl)) {
				check('release zip == local zip', false, 'download failed ' + JSON.stringify(dl));
			} else {
				// Byte equality is the wrong question: the workflow rebuilds the zip
				// from the same tarball, so timestamps and compression differ while the
				// 35 shipped files are identical. Compare every member by content
				// instead — never by size or entry count.
				let verdict;
				try {
					verdict = compareZipMembers(dl, fs.readFileSync(localZip));
				} catch (err) {
					verdict = { ok: false, detail: 'zip could not be read: ' + err.message };
				}
				check(
					'release zip == local zip (same members, same content)',
					verdict.ok === true,
					verdict.ok === true
						? verdict.count + ' members match by sha256'
						: (verdict.detail ?? describeZipDiff(verdict)),
				);
			}
		}
		check('release body is not empty', Boolean((release.body || '').trim()), String((release.body || '').length) + ' chars');
	}

	console.log(failures === 0 ? 'ALL SYNC CHECKS PASSED' : failures + ' SYNC CHECK(S) FAILED');
	process.exit(failures === 0 ? 0 : 1);
};

await main();
