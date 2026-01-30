const { InstanceBase, Regex, runEntrypoint, InstanceStatus } = require('@companion-module/base')
const io = require('socket.io-client')
const UpgradeScripts = require('./upgrades')
const UpdateActions = require('./actions')
const UpdateFeedbacks = require('./feedbacks')
const UpdateVariableDefinitions = require('./variables')
const UpdatePresets = require('./presets')

class SignUpInstance extends InstanceBase {
	constructor(internal) {
		super(internal)
		this.config = {}
		this.socket = null
		this.displayNameById = new Map()
		this.displayIdByName = new Map()
		this.displaySignsById = new Map()
		this.signsByDisplayId = new Map()
		this.activeByDisplayId = new Map()
		this.signById = new Map()
	}

	async init(config) {
		this.config = config
		this.updateStatus(InstanceStatus.Connecting)

		await this.refreshDisplays()
		await this.refreshSigns()

		this.updateActions()
		this.updateFeedbacks()
		this.updateVariableDefinitions()
		this.updatePresets()

		this.connectSocket()
		await this.refreshAllStatuses().catch(() => {})
	}

	async destroy() {
		if (this.socket) {
			try {
				this.socket.close()
			} catch {}
			this.socket = null
		}
	}

	async configUpdated(config) {
		this.config = config
		await this.refreshDisplays().catch(() => {})
		await this.refreshSigns().catch(() => {})
		this.updateActions()
		this.updatePresets()
		this.connectSocket()
		this.checkFeedbacks('active_sign')
	}

	getConfigFields() {
		return [
			{
				type: 'static-text',
				id: 'info',
				label: 'Info',
				value: 'Control SignUP displays (actions + live feedback via Socket.IO). Host & port should point to your SignUP server.',
			},
			{ type: 'textinput', id: 'host', label: 'Host', width: 6, default: 'localhost', regex: Regex.SOMETHING },
			{ type: 'number', id: 'port', label: 'Port', width: 3, default: 5173, min: 1, max: 65535 },
			{ type: 'textinput', id: 'apiKey', label: 'RC API Key (optional)', width: 6 },
		]
	}

	updateActions() {
		UpdateActions(this)
	}

	updateFeedbacks() {
		UpdateFeedbacks(this)
	}

	updateVariableDefinitions() {
		UpdateVariableDefinitions(this)
	}

	updatePresets() {
		UpdatePresets(this)
	}

	getDisplayChoices() {
		const choices = []
		for (const [id, name] of this.displayNameById.entries()) {
			choices.push({ id, label: name || id })
		}
		return choices
	}

	getSignChoices() {
		const choices = []

		if (this.signsByDisplayId.size > 0) {
			const seen = new Set()
			for (const [displayId, signs] of this.signsByDisplayId.entries()) {
				for (const sign of signs || []) {
					if (!sign?.signId) continue
					if (seen.has(sign.signId)) continue
					seen.add(sign.signId)
					const displayLabel = this.displayNameById.get(displayId) || displayId
					const label = `${displayLabel} — ${sign.name || sign.signId}`
					choices.push({ id: sign.signId, label })
				}
			}
			return choices
		}

		for (const [id, sign] of this.signById.entries()) {
			const label = sign?.name || id
			choices.push({ id, label })
		}
		return choices
	}

	getDisplayChoices() {
		const choices = []
		for (const [id, name] of this.displayNameById.entries()) {
			choices.push({ id, label: name || id })
		}
		return choices
	}

	getSignChoices() {
		const choices = []
		for (const [id, sign] of this.signById.entries()) {
			const label = sign?.name || id
			choices.push({ id, label })
		}
		return choices
	}

	connectSocket() {
		try {
			if (this.socket) {
				try {
					this.socket.close()
				} catch {}
				this.socket = null
			}

			const url = `http://${this.config.host}:${this.config.port}`
			const sock = io(url, { transports: ['websocket', 'polling'] })
			this.socket = sock

			sock.on('connect', () => {
				this.updateStatus(InstanceStatus.Ok)
			})

			sock.on('connect_error', (err) => {
				this.log('warn', `socket connect error: ${err?.message || err}`)
				this.updateStatus(InstanceStatus.ConnectionFailure, `${err?.message || err}`)
			})

			sock.on('display_play', (payload) => {
				if (!payload || !payload.displayId) return
				const did = payload.displayId
				const name = this.displayNameById.get(did) || did

				if (payload.sign) {
					this.activeByDisplayId.set(did, { signId: payload.sign.signId, name: payload.sign.name })
					this.setVariableValues({
						last_display_id: did,
						last_display_name: name,
						last_active_sign_id: payload.sign.signId,
						last_active_sign_name: payload.sign.name,
					})
				} else {
					this.activeByDisplayId.delete(did)
					this.setVariableValues({
						last_display_id: did,
						last_display_name: name,
						last_active_sign_id: '',
						last_active_sign_name: '',
					})
				}

				this.checkFeedbacks('active_sign')
			})
		} catch (e) {
			this.updateStatus(InstanceStatus.UnknownError, 'socket init failed')
			this.log('error', `socket init failed: ${e}`)
		}
	}

	url(pathname) {
		return `http://${this.config.host}:${this.config.port}${pathname}`
	}

	normalizeDisplaySelector(sel) {
		const maybeId = this.displayIdByName.get(sel) || sel
		if (this.displayNameById.has(maybeId)) return maybeId
		return null
	}

	applyDisplaySigns(displayId, display) {
		const raw = display && (display.signs || display.signIds || display.sign_ids)
		if (!raw) return

		if (Array.isArray(raw)) {
			this.displaySignsById.set(displayId, raw)
		} else if (typeof raw === 'object') {
			this.displaySignsById.set(displayId, Object.values(raw))
		}
	}

	async refreshDisplays() {
		try {
			const headers = {}
			if (this.config.apiKey) headers['X-API-Key'] = this.config.apiKey
			const r = await fetch(this.url('/api/rc/v1/displays'), { headers })
			if (!r.ok) throw new Error(`HTTP ${r.status}`)
			const rows = await r.json()

			this.displayNameById.clear()
			this.displayIdByName.clear()
			this.displaySignsById.clear()

			for (const d of rows) {
				this.displayNameById.set(d.id, d.name)
				this.displayIdByName.set(d.name, d.id)
				this.applyDisplaySigns(d.id, d)
			}
		} catch (e) {
			this.log('warn', `refreshDisplays failed: ${e}`)
		}
	}

	async refreshSigns() {
		try {
			const headers = {}
			if (this.config.apiKey) headers['X-API-Key'] = this.config.apiKey
			this.signById.clear()
			this.signsByDisplayId.clear()

			// Prefer per-display sign lists if displays are known
			if (this.displayNameById.size > 0) {
				const promises = []
				for (const [displayId] of this.displayNameById.entries()) {
					promises.push(this.refreshSignsForDisplay(displayId, headers))
				}
				await Promise.all(promises)
				return
			}

			let r = await fetch(this.url('/api/rc/v1/signs'), { headers })
			if (!r.ok) {
				r = await fetch(this.url('/api/signs'), { headers })
			}
			if (!r.ok) throw new Error(`HTTP ${r.status}`)

			const data = await r.json()
			if (Array.isArray(data)) {
				for (const sign of data) {
					if (!sign) continue
					const signId = sign.id || sign.signId
					if (!signId) continue
					this.signById.set(signId, { id: signId, ...(sign || {}) })
				}
			} else if (data && typeof data === 'object') {
				for (const [id, sign] of Object.entries(data)) {
					this.signById.set(id, { id, ...(sign || {}) })
				}
			}
		} catch (e) {
			this.log('warn', `refreshSigns failed: ${e}`)
		}
	}

	async refreshSignsForDisplay(displayId, headers) {
		try {
			const r = await fetch(this.url(`/api/rc/v1/signs?display=${encodeURIComponent(displayId)}`), { headers })
			if (!r.ok) throw new Error(`HTTP ${r.status}`)
			const rows = await r.json()
			const signs = Array.isArray(rows)
				? rows
						.map((s) => ({
							signId: s?.signId || s?.id,
							name: s?.name || s?.signId || s?.id,
						}))
						.filter((s) => s.signId)
				: []
			this.signsByDisplayId.set(displayId, signs)

			if (!this.displaySignsById.has(displayId) || (this.displaySignsById.get(displayId) || []).length === 0) {
				this.displaySignsById.set(
					displayId,
					signs.map((s) => s.signId)
				)
			}

			for (const s of signs) {
				this.signById.set(s.signId, { id: s.signId, name: s.name })
			}
		} catch (e) {
			this.log('warn', `refreshSigns failed for ${displayId}: ${e}`)
			this.signsByDisplayId.set(displayId, [])
		}
	}

	async statusForDisplay(displaySel) {
		try {
			const headers = {}
			if (this.config.apiKey) headers['X-API-Key'] = this.config.apiKey
			const r = await fetch(this.url(`/api/rc/v1/status?display=${encodeURIComponent(displaySel)}`), { headers })
			if (!r.ok) throw new Error(`HTTP ${r.status}`)
			return await r.json()
		} catch {
			return null
		}
	}

	async refreshAllStatuses() {
		for (const [did] of this.displayNameById.entries()) {
			const st = await this.statusForDisplay(did)
			if (st && st.active) {
				this.activeByDisplayId.set(did, { signId: st.active.signId, name: st.active.name })
			} else {
				this.activeByDisplayId.delete(did)
			}
		}

		this.checkFeedbacks('active_sign')
	}
}

runEntrypoint(SignUpInstance, UpgradeScripts)
