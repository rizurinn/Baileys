import { strict as assert } from 'node:assert'
import { mock, test } from 'node:test'
import { downloadContentFromMessage } from '../../Utils/messages-media.js'

void test('media downloads choose a usable host', async () => {
	const stopped = new Error('stop before network request')
	const rejectFetch: typeof fetch = async () => {
		throw stopped
	}

	const fetchMock = mock.method(globalThis, 'fetch', rejectFetch)
	const cases = [
		{ url: 'https://a.whatsapp.net/placeholder', expected: 'https://mmg.whatsapp.net/media/test' },
		{ url: 'https://cdn.whatsapp.net/original', expected: 'https://cdn.whatsapp.net/media/test' },
		{ url: 'invalid URL', expected: 'https://mmg.whatsapp.net/media/test' },
		{ url: undefined, expected: 'https://mmg.whatsapp.net/media/test' },
		{
			url: 'https://a.whatsapp.net/placeholder',
			host: 'override.example',
			expected: 'https://override.example/media/test'
		}
	]

	try {
		for (const { url, host, expected } of cases) {
			fetchMock.mock.resetCalls()
			await assert.rejects(
				downloadContentFromMessage({ mediaKey: Buffer.alloc(32), directPath: '/media/test', url }, 'image', { host }),
				stopped
			)
			assert.equal(fetchMock.mock.calls[0]?.arguments[0], expected)
		}
	} finally {
		fetchMock.mock.restore()
	}
})
