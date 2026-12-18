const EXPECTED_HASH = "e355581458e2a39e8d3d4a969f896134b5c5b71802f7a0b6011b088b9b70415c";

async function verifyCode(code) {
	if (!code) return false;
	const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
	return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('') === EXPECTED_HASH;
}

function isAuth() {
	return sessionStorage.getItem('tolerixia_auth') === EXPECTED_HASH;
}

function openEditor() {
	document.body.classList.add('editor-open');
	document.querySelectorAll('[data-editable]').forEach(el => el.contentEditable = "true");
}

function closeEditor() {
	document.body.classList.remove('editor-open');
	document.querySelectorAll('[data-editable]').forEach(el => el.contentEditable = "false");
}

function updateOnlineUI(offline) {
	document.body.classList.toggle('site-offline', offline);
	const btn = document.getElementById('toggle-online-btn');
	if (btn) {
		btn.textContent = offline ? "Site staat OFFLINE (Zet Online)" : "Site staat ONLINE (Zet Offline)";
		btn.className = offline ? "jw-action-btn btn-status-online" : "jw-action-btn btn-status-offline";
	}
}

function getBlocks() {
	return JSON.parse(localStorage.getItem('tolerixia_blocks') || '[]');
}

function saveBlocks(blocks) {
	localStorage.setItem('tolerixia_blocks', JSON.stringify(blocks));
	document.querySelectorAll('.dyn-block').forEach(el => el.remove());
	blocks.forEach((b, i) => renderBlock(b, i));
	if (isAuth()) openEditor();
}

function renderBlock(b, idx) {
	const div = document.createElement('div');
	div.className = 'editable-block dyn-block';
	div.dataset.idx = idx;
	const ctrls = `<div class="block-controls"><button type="button" class="ctrl-mini" onclick="moveBlk(${idx},-1)">↑</button><button type="button" class="ctrl-mini" onclick="moveBlk(${idx},1)">↓</button><button type="button" class="ctrl-mini ctrl-del" onclick="delBlk(${idx})">🗑️</button></div>`;

	if (b.type === 'photo' || b.type === 'video') {
		div.classList.add('media-item');
		let media = `<img src="${b.url}" alt="" />`;
		if (b.type === 'video') {
			if (b.url.includes('youtu')) {
				const id = b.url.includes('v=') ? b.url.split('v=')[1].split('&')[0] : b.url.split('/').pop();
				media = `<iframe src="https://youtube.com{id}" allowfullscreen></iframe>`;
			} else {
				media = `<video src="${b.url}" controls></video>`;
			}
		}
		div.innerHTML = `${ctrls}${media}<div class="media-caption"><h4 class="d-t" data-editable>${b.title}</h4><p class="d-d" data-editable>${b.desc}</p></div>`;
		document.getElementById('media-gallery').appendChild(div);
	} else if (b.type === 'service') {
		div.classList.add('card');
		div.innerHTML = `${ctrls}<h3 class="d-t" data-editable>${b.title}</h3><p class="d-d" data-editable>${b.desc}</p>`;
		document.getElementById('services-grid').appendChild(div);
	} else {
		div.classList.add('custom-text-box');
		div.innerHTML = `${ctrls}<h3 class="d-t" data-editable>${b.title}</h3><p class="d-d" data-editable>${b.desc}</p>`;
		document.getElementById('custom-blocks-container').appendChild(div);
	}
}

window.moveBlk = (i, dir) => {
	if (!isAuth()) return;
	const b = getBlocks();
	if (i + dir < 0 || i + dir >= b.length) return;
	[b[i], b[i + dir]] = [b[i + dir], b[i]];
	saveBlocks(b);
};

window.delBlk = (i) => {
	if (!isAuth() || !confirm("Blok verwijderen?")) return;
	const b = getBlocks();
	b.splice(i, 1);
	saveBlocks(b);
};

window.removeStaticBlock = (btn) => {
	if (isAuth() && confirm("Onderdeel verbergen?")) {
		btn.closest('.editable-block').style.display = 'none';
	}
};

document.addEventListener('DOMContentLoaded', () => {
	updateOnlineUI(localStorage.getItem('tolerixia_offline') === 'true');
	document.querySelectorAll('[data-editable]').forEach(el => {
		const saved = localStorage.getItem('tolerixia_t_' + el.getAttribute('data-editable'));
		if (saved) el.innerHTML = saved;
	});
	getBlocks().forEach((b, i) => renderBlock(b, i));
	if (isAuth()) openEditor();

	document.addEventListener('input', (e) => {
		if (!isAuth()) return;
		const t = e.target.closest('[data-editable]');
		if (!t) return;
		const k = t.getAttribute('data-editable');
		if (k) {
			localStorage.setItem('tolerixia_t_' + k, t.innerHTML);
		} else {
			const b = getBlocks();
			document.querySelectorAll('.dyn-block').forEach(el => {
				const i = parseInt(el.dataset.idx);
				if (b[i]) {
					b[i].title = el.querySelector('.d-t').innerHTML;
					b[i].desc = el.querySelector('.d-d').innerHTML;
				}
			});
			localStorage.setItem('tolerixia_blocks', JSON.stringify(b));
		}
	});

	async function login() {
		if (isAuth()) { openEditor(); return; }
		const p = prompt("Voer je geheime Tolerixia toegangscode in:");
		if (await verifyCode(p)) {
			sessionStorage.setItem('tolerixia_auth', EXPECTED_HASH);
			openEditor();
		} else if (p !== null) {
			alert("Onjuiste toegangscode.");
		}
	}

	document.getElementById('secret-login-trigger').addEventListener('click', login);
	document.addEventListener('keydown', (e) => {
		if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'e') login();
	});

	document.getElementById('toggle-online-btn').addEventListener('click', () => {
		if (!isAuth()) return;
		const next = !document.body.classList.contains('site-offline');
		localStorage.setItem('tolerixia_offline', next);
		updateOnlineUI(next);
	});

	document.getElementById('add-text-btn').addEventListener('click', () => {
		if (!isAuth()) return;
		const title = prompt("Titel:", "Nieuwe sectie") || "Titel";
		const desc = prompt("Tekst:", "Typ hier uw tekst...") || "Tekst";
		const b = getBlocks(); b.push({ type: 'text', title, desc }); saveBlocks(b);
	});

	document.getElementById('add-photo-btn').addEventListener('click', () => {
		if (!isAuth()) return;
		const url = prompt("Link (URL) naar foto:"); if (!url) return;
		const title = prompt("Titel:", "CAD Project") || "Project";
		const desc = prompt("Beschrijving:", "") || "";
		const b = getBlocks(); b.push({ type: 'photo', url: url.trim(), title, desc }); saveBlocks(b);
	});

	document.getElementById('add-video-btn').addEventListener('click', () => {
		if (!isAuth()) return;
		const url = prompt("YouTube of MP4 link:"); if (!url) return;
		const title = prompt("Titel:", "Video") || "Video";
		const desc = prompt("Beschrijving:", "") || "";
		const b = getBlocks(); b.push({ type: 'video', url: url.trim(), title, desc }); saveBlocks(b);
	});

	document.getElementById('add-service-btn').addEventListener('click', () => {
		if (!isAuth()) return;
		const title = prompt("Naam dienst:", "Nieuwe Dienst") || "Dienst";
		const desc = prompt("Uitleg:", "Omschrijving...") || "";
		const b = getBlocks(); b.push({ type: 'service', title, desc }); saveBlocks(b);
	});

	document.getElementById('publish-btn').addEventListener('click', () => {
		if (!isAuth()) return;
		closeEditor();
		const html = document.getElementById('main-content').innerHTML;
		openEditor();
		navigator.clipboard.writeText(html).then(() => alert("Gekopieerd! Plak dit in GitHub om je wijzigingen live te zetten."));
	});

	document.getElementById('reset-btn').addEventListener('click', () => {
		if (isAuth() && confirm("Alle lokale wijzigingen wissen?")) {
			Object.keys(localStorage).forEach(k => { if (k.startsWith('tolerixia_')) localStorage.removeItem(k); });
			location.reload();
		}
	});

	document.getElementById('logout-btn').addEventListener('click', () => {
		sessionStorage.removeItem('tolerixia_auth');
		closeEditor();
	});

	document.getElementById('send-mail-btn').addEventListener('click', async () => {
		const name = document.getElementById('c-name').value.trim();
		const email = document.getElementById('c-email').value.trim();
		const service = document.getElementById('c-service').value;
		const phone = document.getElementById('c-phone').value.trim();
		const message = document.getElementById('c-msg').value.trim();
		const status = document.getElementById('mail-status');

		if (!name || !email || !message) {
			status.style.color = "#dc2626";
			status.textContent = "Vul alstublieft uw naam, e-mailadres en omschrijving in.";
			return;
		}
		status.style.color = "#2563eb";
		status.textContent = "Bezig met verzenden...";

		try {
			const res = await fetch("https://formsubmit.co", {
				method: "POST",
				headers: { "Content-Type": "application/json", "Accept": "application/json" },
				body: JSON.stringify({ Naam: name, Email: email, Opdracht: service, Telefoon: phone, Bericht: message, _subject: "Nieuwe aanvraag via Tolerixia website" })
			});
			if (res.ok) {
				status.style.color = "#16a34a";
				status.textContent = "Bedankt! Uw aanvraag is verzonden naar tolerixia@gmail.com.";
				document.getElementById('c-name').value = "";
				document.getElementById('c-email').value = "";
				document.getElementById('c-phone').value = "";
				document.getElementById('c-msg').value = "";
			} else {
				throw new Error();
			}
		} catch {
			status.style.color = "#dc2626";
			status.textContent = "Er ging iets mis. Mail rechtstreeks naar tolerixia@gmail.com.";
		}
	});
});
