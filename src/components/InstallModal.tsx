import React, { useRef } from 'react';
import { X, Download, Smartphone, Package, Upload, FileJson } from 'lucide-react';

interface InstallModalProps {
  open: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstallPWA: () => Promise<boolean>;
  onExportSettings: () => void;
  onImportSettings: (rawJson: string) => void;
}

export const InstallModal: React.FC<InstallModalProps> = ({
  open,
  onClose,
  isInstallable,
  isInstalled,
  isIOS,
  onInstallPWA,
  onExportSettings,
  onImportSettings,
}) => {
  const importRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
    >
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-hairline-strong bg-surface p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 border-b border-hairline pb-3">
          <h2
            id="install-modal-title"
            className="font-display text-lg font-semibold text-slate-100"
          >
            Mobil Kurulum ve APK Rehberi
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-surface-elevated hover:text-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-5 text-sm text-slate-300">
          {/* Option 1: Direct Install (PWA) */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-medium text-slate-100">
              <Smartphone className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>1. Anında Uygulama Olarak Kur (Önerilen)</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Sonic Apex Pro tam çevrimdışı destekli bir Progressive Web App (PWA) olarak yapılandırıldı.
              Android Chrome üzerinden doğrudan tam ekran uygulama gibi yükleyebilirsiniz.
            </p>
            {isInstalled ? (
              <div className="text-xs font-medium text-accent">
                Uygulama bu cihaza zaten kurulmuş durumda.
              </div>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={async () => {
                  await onInstallPWA();
                  onClose();
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-xs font-semibold text-canvas hover:bg-cyan-300"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Cihaza Kur</span>
              </button>
            ) : isIOS ? (
              <p className="rounded-xl border border-hairline bg-canvas p-3 text-xs text-slate-300">
                Safari alt çubuğundaki <strong>Paylaş</strong> simgesine dokunun ve{' '}
                <strong>Ana Ekrana Ekle</strong> seçeneğini seçin.
              </p>
            ) : (
              <p className="rounded-xl border border-hairline bg-canvas p-3 text-xs text-slate-400">
                Android Chrome menüsünden (⋮) <strong>Uygulamayı yükle</strong> veya{' '}
                <strong>Ana ekrana ekle</strong> seçeneğine dokunun.
              </p>
            )}
          </div>

          {/* Option 2: Real Android APK Generation */}
          <div className="space-y-2 border-t border-hairline pt-4">
            <div className="flex items-center gap-2 font-medium text-slate-100">
              <Package className="h-4 w-4 text-amber-warm" aria-hidden="true" />
              <span>2. Kurulabilir .APK Dosyası Üretme</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Bu bulut ortamında Android SDK / Gradle bulunmadığı için imzalı <code className="font-mono text-slate-200">.apk</code>{' '}
              dosyası doğrudan burada derlenemiyor. Ancak hazır manifest ve simgelerle birkaç dakikada APK alabilirsiniz:
            </p>
            <ol className="list-decimal space-y-1.5 pl-4 text-xs text-slate-300 leading-relaxed">
              <li>
                Uygulamayı yayınlayın ve genel HTTPS bağlantısını kopyalayın.
              </li>
              <li>
                <strong>PWABuilder</strong> (<span className="font-mono text-slate-400">pwabuilder.com</span>) sitesine adresi yapıştırın,{' '}
                <strong>Package for Stores → Android</strong> bölümünden hazır imzalı APK / AAB paketini indirin.
              </li>
              <li>
                Alternatif olarak yerel bilgisayarınızda <strong>Capacitor</strong> (<span className="font-mono text-slate-400">npx cap add android</span>) veya{' '}
                <strong>Bubblewrap</strong> ile kendi APK dosyanızı derleyebilirsiniz.
              </li>
            </ol>
          </div>

          {/* Backup & Restore */}
          <div className="space-y-2 border-t border-hairline pt-4">
            <div className="flex items-center gap-2 font-medium text-slate-100">
              <FileJson className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>Ayar Yedeği (EQ ve Ön Ayarlar)</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportSettings}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-hairline-strong bg-surface-elevated px-3 text-xs font-medium text-slate-100 hover:border-accent/60"
              >
                <Download className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>JSON Dışa Aktar</span>
              </button>
              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      onImportSettings(reader.result);
                    }
                  };
                  reader.readAsText(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-hairline bg-surface-elevated px-3 text-xs font-medium text-slate-300 hover:text-slate-100"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>JSON İçe Aktar</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
