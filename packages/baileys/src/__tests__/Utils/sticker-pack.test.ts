import { expect, it } from '@jest/globals'
import sharp from 'sharp'
import type { StickerPack, WAMediaUploadFunction } from '../../Types'
import { generateWAMessageContent } from '../../Utils/messages'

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

it('sticker pack accepts more than 30 stickers', async () => {
	const pack = await makePack(31)
	const result = await generateWAMessageContent({ stickerPack: pack }, { upload })

	expect(result.stickerPackMessage?.stickers?.length).toBe(31)
})

it('flat sticker-pack form accepts 60 stickers', async () => {
	const pack = await makePack(60)
	const { stickers, ...metadata } = pack
	const result = await generateWAMessageContent({ ...metadata, stickers }, { upload })

	expect(result.stickerPackMessage?.stickers?.length).toBe(60)
})

it('sticker pack rejects more than 60 stickers', async () => {
	const pack = await makePack(61)

	await expect(generateWAMessageContent({ stickerPack: pack }, { upload })).rejects.toThrow(
		'between 1 and 60 valid stickers'
	)
})
