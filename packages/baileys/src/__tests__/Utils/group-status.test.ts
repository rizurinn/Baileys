import { expect, it } from '@jest/globals'
import { getGroupStatusRevokeMetaNode, isGroupStatusDelete, shouldDecodeStatusStanza } from '../../Utils/group-status'
import type { BinaryNode } from '../../WABinary'

const statusNode = (from: string | undefined, withEnc: boolean): BinaryNode => ({
	tag: 'status',
	attrs: from ? { from, type: 'media', id: 'AC00', participant: '111@lid' } : { type: 'media' },
	content: withEnc ? [{ tag: 'enc', attrs: { mediatype: 'image', v: '2', type: 'skmsg' } }] : []
})

it('group status stanza with enc is decoded', () => {
	expect(shouldDecodeStatusStanza(statusNode('1203630000000000@g.us', true))).toBe(true)
})

it('group status stanza without enc is only acked', () => {
	expect(shouldDecodeStatusStanza(statusNode('1203630000000000@g.us', false))).toBe(false)
})

it('contact status broadcast is only acked', () => {
	expect(shouldDecodeStatusStanza(statusNode('status@broadcast', true))).toBe(false)
})

it('status stanza without from is only acked', () => {
	expect(shouldDecodeStatusStanza(statusNode(undefined, true))).toBe(false)
})

it('group status revoke meta node matches the verified shape', () => {
	expect(getGroupStatusRevokeMetaNode()).toEqual({
		tag: 'meta',
		attrs: { is_group_status: 'true', origin: 'group_status' }
	})
})

it('delete flagged as group status is detected', () => {
	expect(isGroupStatusDelete({ delete: { remoteJid: '1@g.us', id: 'X' }, isGroupStatus: true })).toBe(true)
})

it('plain delete is not a group status delete', () => {
	expect(isGroupStatusDelete({ delete: { remoteJid: '1@g.us', id: 'X' } })).toBe(false)
	expect(isGroupStatusDelete({ delete: { remoteJid: '1@g.us', id: 'X' }, isGroupStatus: false })).toBe(false)
})

it('group status flag without delete is not a delete', () => {
	expect(isGroupStatusDelete({ isGroupStatus: true })).toBe(false)
})
