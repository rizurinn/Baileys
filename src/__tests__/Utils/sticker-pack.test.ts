import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import sharp from 'sharp'
import type { StickerPack, WAMediaUploadFunction } from '../../Types/Message.js'
import { generateWAMessageContent } from '../../Utils/messages.js'

const upload: WAMediaUploadFunction = async () => ({
	mediaUrl: 'https://example.test/media',
	directPath: '/media/test',
	ts: Date.now()
})

const makePack = async (count: number): Promise<StickerPack> => {
	const stickers = await Promise.all(
		Array.from({ length: count }, (_, index) =>
			sharp({
				create: {
					width: 16,
					height: 16,
					channels: 4,
					background: { r: index, g: index * 3, b: index * 5, alpha: 1 }
				}
			})
				.webp()
				.toBuffer()
		)
	)
	const cover = await sharp({
		create: { width: 32, height: 32, channels: 4, background: { r: 60, g: 40, b: 20, alpha: 1 } }
	})
		.png()
		.toBuffer()

	return {
		name: 'Test pack',
		publisher: 'Baileys test',
		cover,
		stickers: stickers.map((data, index) => ({ data, emojis: [String(index)] }))
	}
}

void test('sticker pack accepts more than 30 stickers', async () => {
	const pack = await makePack(31)
	const result = await generateWAMessageContent({ stickerPack: pack }, { upload })

	assert.equal(result.stickerPackMessage?.stickers?.length, 31)
})

void test('flat sticker-pack form accepts 60 stickers', async () => {
	const pack = await makePack(60)
	const { stickers, ...metadata } = pack
	const result = await generateWAMessageContent({ ...metadata, stickers }, { upload })

	assert.equal(result.stickerPackMessage?.stickers?.length, 60)
})

void test('sticker pack rejects more than 60 stickers', async () => {
	const pack = await makePack(61)

	await assert.rejects(generateWAMessageContent({ stickerPack: pack }, { upload }), error =>
		(error as Error).message.includes('between 1 and 60 valid stickers')
	)
})
