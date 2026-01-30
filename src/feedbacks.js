const { combineRgb } = require('@companion-module/base')

module.exports = function (self) {
	self.setFeedbackDefinitions({
		active_sign: {
			name: 'Active Sign matches',
			type: 'boolean',
			description: 'Turns true when the display’s active sign matches Sign ID',
			options: [
				{ type: 'textinput', id: 'display', label: 'Display (id or exact name)', default: '' },
				{ type: 'textinput', id: 'sign', label: 'Sign ID to match', default: '' },
			],
		defaultStyle: { color: combineRgb(255, 255, 255), bgcolor: combineRgb(0, 255, 0) },
			callback: (fb) => {
				const displaySel = (fb.options.display || '').trim()
				const signWanted = (fb.options.sign || '').trim()
				if (!displaySel || !signWanted) return false

				const did = self.normalizeDisplaySelector(displaySel)
				if (!did) return false

				const cur = self.activeByDisplayId.get(did)
				return !!(cur && cur.signId === signWanted)
			},
		},
	})
}
