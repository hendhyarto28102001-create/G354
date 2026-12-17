/* ==========================================
   G354 - Sistem Absensi Peserta
   File: script.js
   ========================================== */

const STORAGE_KEY = 'g354_absensi_data';
const QR_KEY = 'g354_active_qr';

let html5QrCode = null;
let qrGenerator = null;
let currentQRCodeValue = localStorage.getItem(QR_KEY) || 'G354-HADIR-2026';

// ==========================================
// INISIALISASI HALAMAN
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const adminQrInput = document.getElementById('admin-qr-input');
    const hintQrCode = document.getElementById('hint-qr-code');

    if (adminQrInput) adminQrInput.value = currentQRCodeValue;
    if (hintQrCode) hintQrCode.textContent = currentQRCodeValue;

    renderQRCode(currentQRCodeValue);
    renderRekapTable();
});

// ==========================================
// NOTIFIKASI TOAST KUSTOM
// ==========================================
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const colors = {
        success: '#059669',
        error: '#e11d48',
        info: '#1e293b',
        warning: '#d97706'
    };

    const icons = {
        success: 'fa-circle-check',
        error: 'fa-circle-exclamation',
        info: 'fa-circle-info',
        warning: 'fa-triangle-exclamation'
    };

    const toast = document.createElement('div');
    toast.className = 'toast fade-in';
    toast.style.backgroundColor = colors[type] || colors.info;
    toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i><span>${message}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3200);
}

// ==========================================
// MODAL KONFIRMASI HAPUS
// ==========================================
function openConfirmModal() {
    const data = getAbsensiData();
    if (data.length === 0) {
        showToast('Tidak ada data untuk dihapus.', 'info');
        return;
    }

    const modal = document.getElementById('confirm-modal');
    if (!modal) return;

    modal.classList.remove('hidden');
    modal.classList.add('flex');

    const confirmBtn = document.getElementById('modal-confirm-btn');
    if (confirmBtn) {
        confirmBtn.onclick = () => {
            localStorage.removeItem(STORAGE_KEY);
            renderRekapTable();
            closeConfirmModal();
            showToast('Semua data absensi berhasil dihapus.', 'success');
        };
    }
}

function closeConfirmModal() {
    const modal = document.getElementById('confirm-modal');
    if (!modal) return;

    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

// ==========================================
// NAVIGASI TAB (PESERTA / ADMIN)
// ==========================================
function switchTab(tab) {
    const viewPeserta = document.getElementById('view-peserta');
    const viewAdmin = document.getElementById('view-admin');
    const btnPeserta = document.getElementById('tab-btn-peserta');
    const btnAdmin = document.getElementById('tab-btn-admin');

    if (tab === 'peserta') {
        viewPeserta.classList.remove('hidden');
        viewAdmin.classList.add('hidden');
        btnPeserta.classList.add('active');
        btnAdmin.classList.remove('active');
    } else {
        stopScanner();
        viewPeserta.classList.add('hidden');
        viewAdmin.classList.remove('hidden');
        btnAdmin.classList.add('active');
        btnPeserta.classList.remove('active');
        renderRekapTable();
    }
}

// ==========================================
// INDIKATOR LANGKAH (STEPPER)
// ==========================================
function setStep(step) {
    for (let i = 1; i <= 3; i++) {
        const stepSection = document.getElementById(`peserta-step-${i}`);
        const indicator = document.getElementById(`step-ind-${i}`);

        if (stepSection) {
            stepSection.classList.toggle('hidden', i !== step);
        }
        if (indicator) {
            indicator.classList.toggle('active', i <= step);
        }
    }

    const line1 = document.getElementById('step-line-1');
    const line2 = document.getElementById('step-line-2');
    if (line1) line1.classList.toggle('active', step >= 2);
    if (line2) line2.classList.toggle('active', step >= 3);
}

// ==========================================
// KAMERA QR CODE SCANNER
// ==========================================
function startScanner() {
    const placeholder = document.getElementById('camera-placeholder');
    const btnStart = document.getElementById('btn-start-scan');
    const btnStop = document.getElementById('btn-stop-scan');

    if (placeholder) placeholder.classList.add('hidden');

    if (typeof Html5Qrcode === 'undefined') {
        showToast('Library Html5Qrcode belum dimuat.', 'error');
        return;
    }

    html5QrCode = new Html5Qrcode('reader');
    html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
            stopScanner();
            handleScanResult(decodedText);
        },
        () => {
            // Abaikan error pembacaan frame kosong
        }
    ).then(() => {
        if (btnStart) btnStart.classList.add('hidden');
        if (btnStop) btnStop.classList.remove('hidden');
    }).catch(() => {
        showToast('Gagal mengakses kamera. Pastikan izin kamera diaktifkan.', 'error');
        if (placeholder) placeholder.classList.remove('hidden');
    });
}

function stopScanner() {
    const btnStart = document.getElementById('btn-start-scan');
    const btnStop = document.getElementById('btn-stop-scan');

    if (html5QrCode && html5QrCode.isScanning) {
        html5QrCode.stop().then(() => {
            html5QrCode.clear();
            if (btnStart) btnStart.classList.remove('hidden');
            if (btnStop) btnStop.classList.add('hidden');
        }).catch(() => {});
    } else {
        if (btnStart) btnStart.classList.remove('hidden');
        if (btnStop) btnStop.classList.add('hidden');
    }
}

function simulateScan() {
    stopScanner();
    handleScanResult(currentQRCodeValue);
}

function handleScanResult(token) {
    if (token.trim() === currentQRCodeValue) {
        const verifiedToken = document.getElementById('verified-token');
        if (verifiedToken) verifiedToken.textContent = token;
        setStep(2);
        showToast('QR Code valid! Silakan lengkapi form absensi.', 'success');
    } else {
        showToast(`QR Code tidak valid: "${token}"`, 'error');
    }
}

// ==========================================
// SUBMIT FORM ABSENSI
// ==========================================
function submitAbsensi(event) {
    event.preventDefault();

    const nama = document.getElementById('input-nama').value.trim();
    const idAnggota = document.getElementById('input-id').value.trim();
    const divisi = document.getElementById('input-divisi').value;
    const statusInput = document.querySelector('input[name="status"]:checked');
    const status = statusInput ? statusInput.value : 'Hadir';
    const catatan = document.getElementById('input-catatan').value.trim();
    const waktu = new Date().toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short'
    });

    const entry = {
        id: Date.now(),
        waktu,
        nama,
        idAnggota,
        divisi,
        status,
        catatan
    };

    const list = getAbsensiData();
    list.unshift(entry);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));

    // Tampilkan ringkasan di Langkah 3
    document.getElementById('res-nama').textContent = nama;
    document.getElementById('res-id-divisi').textContent = `${idAnggota} • ${divisi}`;
    document.getElementById('res-status').textContent = status;
    document.getElementById('res-waktu').textContent = waktu;

    setStep(3);
    showToast('Absensi berhasil disimpan!', 'success');
}

function resetPesertaFlow() {
    const form = document.getElementById('absen-form');
    if (form) form.reset();
    setStep(1);
}

// ==========================================
// GENERATOR QR CODE (PANEL ADMIN)
// ==========================================
function renderQRCode(text) {
    const container = document.getElementById('qrcode-display');
    if (!container || typeof QRCode === 'undefined') return;

    container.innerHTML = '';
    qrGenerator = new QRCode(container, {
        text: text,
        width: 150,
        height: 150,
        colorDark: '#0f172a',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.H
    });
}

function updateQRCode() {
    const input = document.getElementById('admin-qr-input');
    const val = input ? input.value.trim() : '';

    if (!val) {
        showToast('Kode QR tidak boleh kosong.', 'warning');
        return;
    }

    currentQRCodeValue = val;
    localStorage.setItem(QR_KEY, val);

    const hint = document.getElementById('hint-qr-code');
    if (hint) hint.textContent = val;

    renderQRCode(val);
    showToast('QR Code berhasil diperbarui.', 'success');
}

// ==========================================
// MANAJEMEN DATA & TABEL REKAP
// ==========================================
function getAbsensiData() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
        return [];
    }
}

function renderRekapTable() {
    const data = getAbsensiData();
    const totalBadge = document.getElementById('total-badge');
    const tbody = document.getElementById('rekap-tbody');

    if (totalBadge) totalBadge.textContent = data.length;
    if (!tbody) return;

    if (data.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; padding: 2.5rem; color: #94a3b8;">
                    Belum ada data absensi tercatat.
                </td>
            </tr>
        `;
        return;
    }

    const badgeClass = {
        Hadir: 'badge-hadir',
        Izin: 'badge-izin',
        Sakit: 'badge-sakit'
    };

    tbody.innerHTML = data.map(item => `
        <tr>
            <td style="white-space: nowrap; font-size: 0.75rem; color: #64748b;">${item.waktu}</td>
            <td>
                <div style="font-weight: 600; color: #1e293b;">${item.nama}</div>
                <div style="font-size: 0.75rem; color: #94a3b8; font-family: monospace;">${item.idAnggota}</div>
            </td>
            <td>${item.divisi}</td>
            <td>
                <span class="badge ${badgeClass[item.status] || ''}">${item.status}</span>
            </td>
            <td style="font-size: 0.75rem; color: #64748b;">${item.catatan || '-'}</td>
        </tr>
    `).join('');
}

// ==========================================
// EKSPOR DATA KE CSV
// ==========================================
function exportCSV() {
    const data = getAbsensiData();
    if (data.length === 0) {
        showToast('Tidak ada data untuk diekspor.', 'warning');
        return;
    }

    const headers = ['Waktu', 'Nama Lengkap', 'ID Anggota', 'Divisi', 'Status', 'Catatan'];
    const rows = data.map(d =>
        [d.waktu, d.nama, d.idAnggota, d.divisi, d.status, d.catatan || '']
            .map(v => `"${String(v).replace(/"/g, '""')}"`)
            .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `Rekap_Absensi_G354_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();

    URL.revokeObjectURL(url);
    showToast('File CSV berhasil diunduh.', 'success');
}