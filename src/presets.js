const { combineRgb } = require('@companion-module/base')

function sanitizeId(value) {
	return String(value || '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_+|_+$/g, '')
}

function normalizeSignId(sign) {
	if (!sign) return null
	if (typeof sign === 'string') return sign
	if (typeof sign === 'object') return sign.signId || sign.id || null
	return null
}

module.exports = function (self) {
	const presets = {}

	presets.refresh_presets = {
		type: 'button',
		category: 'Maintenance',
		name: 'Refresh Presets',
		style: {
			text: 'Refresh\\nPresets',
			size: '14',
			color: combineRgb(255, 255, 255),
			bgcolor: combineRgb(0, 0, 0),
		},
		feedbacks: [],
		steps: [
			{
				down: [
					{
						actionId: 'refresh_presets',
						options: {},
					},
				],
				up: [],
			},
		],
	}

	for (const [displayId, displayName] of self.displayNameById.entries()) {
		const signIds = self.displaySignsById.get(displayId)
		const usableSignIds = Array.isArray(signIds) && signIds.length > 0 ? signIds : Array.from(self.signById.keys())
		if (usableSignIds.length === 0) continue

		for (const rawSignId of usableSignIds) {
			const signId = normalizeSignId(rawSignId)
			if (!signId) continue

			const sign = self.signById.get(signId) || {}
			const signName = sign.name || signId

			const presetId = `play_${sanitizeId(displayId)}_${sanitizeId(signId)}`
			presets[presetId] = {
				type: 'button',
				category: displayName || displayId,
				name: signName,
				style: {
					text: signName,
					size: '14',
					color: combineRgb(255, 255, 255),
					bgcolor: combineRgb(0, 0, 0),
				},
				feedbacks: [
					{
						feedbackId: 'active_sign',
						options: {
							display: displayId,
							sign: signId,
						},
						style: {
							color: combineRgb(0, 0, 0),
							bgcolor: combineRgb(0, 255, 0),
						},
					},
				],
				steps: [
					{
						down: [
							{
								actionId: 'play_sign',
								options: {
									display: displayId,
									sign: signId,
								},
							},
						],
						up: [],
					},
				],
			}
		}
	}

	self.setPresetDefinitions(presets)
}
