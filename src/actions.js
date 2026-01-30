const { InstanceStatus } = require('@companion-module/base')

module.exports = function (self) {
	const displayChoices = self.getDisplayChoices()
	const signChoices = self.getSignChoices()

	self.setActionDefinitions({
		refresh_presets: {
			name: 'Refresh Presets',
			options: [],
			callback: async () => {
				await self.refreshDisplays().catch(() => {})
				await self.refreshSigns().catch(() => {})
				self.updateActions()
				self.updatePresets()
			},
		},
		play_sign: {
			name: 'Play Sign',
			options: [
				{
					type: 'dropdown',
					id: 'display',
					label: 'Display',
					default: displayChoices[0]?.id || '',
					choices: displayChoices,
					allowCustom: true,
				},
				{
					type: 'dropdown',
					id: 'sign',
					label: 'Sign',
					default: signChoices[0]?.id || '',
					choices: signChoices,
					allowCustom: true,
				},
			],
			callback: async (evt) => {
				const display = (evt.options.display || '').trim()
				const sign = (evt.options.sign || '').trim()
				if (!display || !sign) return

				try {
					const url = self.url('/api/rc/v1/play')
					const headers = { 'Content-Type': 'application/json' }
					if (self.config.apiKey) headers['X-API-Key'] = self.config.apiKey

					const resp = await fetch(url, {
						method: 'POST',
						headers,
						body: JSON.stringify({ display, sign }),
					})
					if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
				} catch (e) {
					self.log('error', `Play failed: ${e}`)
					self.updateStatus(InstanceStatus.UnknownError, `Play failed: ${e}`)
				}
			},
		},
	})
}
