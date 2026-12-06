import { type BinaryNode, getBinaryNodeChild, isJidGroup } from '../WABinary/index.js'

/**
 * Group statuses (stories posted to a group) arrive as a top-level `<status>`
 * stanza whose `from` is the group JID and which carries an `<enc>` child.
 * Those must be decoded like a normal group message so they surface in
 * `messages.upsert`; other `<status>` stanzas (e.g. contacts' statuses from
 * `status@broadcast`) only need an ack.
 * See WhiskeySockets/Baileys#2903.
 */
export const shouldDecodeStatusStanza = (node: BinaryNode): boolean =>
	isJidGroup(node.attrs.from) === true && !!getBinaryNodeChild(node, 'enc')

/**
 * Revoking a group status only takes effect when the revoke stanza carries this
 * meta node; without it the server acks the revoke but nothing is removed on
 * recipients' phones.
 * See WhiskeySockets/Baileys#2903.
 */
export const getGroupStatusRevokeMetaNode = (): BinaryNode => ({
	tag: 'meta',
	attrs: { is_group_status: 'true', origin: 'group_status' }
})

/** True when the content is a delete targeting a group status. */
export const isGroupStatusDelete = (content: { delete?: unknown; isGroupStatus?: boolean }): boolean =>
	!!content.delete && content.isGroupStatus === true
