#!/usr/bin/env node
/**
 * Compare two release zip archives by CONTENT, not by bytes.
 *
 * Why: the publish workflow rebuilds the zip from the same tarball with `zip`,
 * so its central directory, timestamps and compression parameters differ from a
 * locally packed zip even though the 35 shipped files are identical. Byte
 * equality therefore failed on every release and had to be papered over by
 * deleting the CI asset and uploading a pre-packed one by hand.
 *
 * The guarantee that matters is "the release asset ships the same files". This
 * module answers exactly that, and it never degrades to "same size" or "same
 * entry count": every member is hashed and compared, and missing or extra
 * members are reported by name.
 *
 * The zip reader is deliberately minimal (stored + deflate, no encryption, no
 * zip64) because it only ever reads archives this project produces.
 */
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const SIG_EOCD = 0x06054b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_LOCAL = 0x04034b50;

/**
 * Read every file member of a zip buffer.
 * @param buf - the whole zip archive.
 * @returns a Map of member name -> sha256 hex digest.
 */
export function zipMemberHashes(buf) {
	const eocd = findEocd(buf);
	const count = buf.readUInt16LE(eocd + 10);
	let offset = buf.readUInt32LE(eocd + 16);
	const members = new Map();
	for (let i = 0; i < count; i += 1) {
		if (buf.readUInt32LE(offset) !== SIG_CENTRAL) throw new Error('bad central directory at ' + offset);
		const flags = buf.readUInt16LE(offset + 8);
		const method = buf.readUInt16LE(offset + 10);
		const compressedSize = buf.readUInt32LE(offset + 20);
		const nameLength = buf.readUInt16LE(offset + 28);
		const extraLength = buf.readUInt16LE(offset + 30);
		const commentLength = buf.readUInt16LE(offset + 32);
		const localOffset = buf.readUInt32LE(offset + 42);
		const name = buf.toString('utf8', offset + 46, offset + 46 + nameLength);
		offset += 46 + nameLength + extraLength + commentLength;
		// Directory entries carry no content and are not shipped files.
		if (name.endsWith('/')) continue;
		if (flags & 0x1) throw new Error('encrypted member: ' + name);
		if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== SIG_LOCAL) throw new Error('bad local header for ' + name);
		const localNameLength = buf.readUInt16LE(localOffset + 26);
		const localExtraLength = buf.readUInt16LE(localOffset + 28);
		const start = localOffset + 30 + localNameLength + localExtraLength;
		const raw = buf.subarray(start, start + compressedSize);
		let data;
		if (method === 0) data = raw;
		else if (method === 8) data = zlib.inflateRawSync(raw);
		else throw new Error('unsupported compression method ' + method + ' for ' + name);
		members.set(name, crypto.createHash('sha256').update(data).digest('hex'));
	}
	return members;
}

/** Locate the end-of-central-directory record, scanning back over its comment. */
function findEocd(buf) {
	const min = Math.max(0, buf.length - 0xffff - 22);
	for (let i = buf.length - 22; i >= min; i -= 1) {
		if (buf.readUInt32LE(i) === SIG_EOCD) return i;
	}
	throw new Error('not a zip archive (no end of central directory)');
}

/**
 * Compare a release zip against the local one by member name and content.
 *
 * @param releaseBuf - the asset downloaded from the release.
 * @param localBuf - the zip packed locally.
 * @returns `{ ok, missing, extra, changed, count }`; `ok` is true only when both
 *   sides carry the same members with the same content hashes.
 */
export function compareZipMembers(releaseBuf, localBuf) {
	const release = zipMemberHashes(releaseBuf);
	const local = zipMemberHashes(localBuf);
	const missing = [...local.keys()].filter((name) => !release.has(name)).sort();
	const extra = [...release.keys()].filter((name) => !local.has(name)).sort();
	const changed = [...local.keys()]
		.filter((name) => release.has(name) && release.get(name) !== local.get(name))
		.map((name) => ({ name, release: release.get(name), local: local.get(name) }))
		.sort((a, b) => a.name.localeCompare(b.name));
	return {
		ok: missing.length === 0 && extra.length === 0 && changed.length === 0 && local.size > 0,
		missing,
		extra,
		changed,
		count: local.size,
	};
}

/** One-line, evidence-carrying description of a failed comparison. */
export function describeZipDiff(diff) {
	const parts = [];
	if (diff.missing.length) parts.push('missing from release: ' + diff.missing.join(', '));
	if (diff.extra.length) parts.push('extra in release: ' + diff.extra.join(', '));
	if (diff.changed.length) {
		parts.push('content differs: ' + diff.changed.map((c) => c.name + ' (' + c.release.slice(0, 12) + ' vs ' + c.local.slice(0, 12) + ')').join(', '));
	}
	return parts.length ? parts.join('; ') : 'no differences';
}
