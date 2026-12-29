import React from "react";
import { X, Sun, Moon, Monitor, Check } from "lucide-react";
import type { ThemeMode, ThemeSettings } from "../types/exam";
import { ACCENTS, WALLPAPERS } from "../lib/defaults";

interface ThemeSettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: ThemeSettings;
  onChange: (next: ThemeSettings) => void;
}

export const ThemeSettingsModal: React.FC<ThemeSettingsModalProps> = ({
  open,
  onClose,
  settings,
  onChange,
}) => {
  if (!open) return null;

  const modes: Array<{ id: ThemeMode; label: string; icon: React.ReactNode }> = [
    { id: "light", label: "Light", icon: <Sun className="w-4 h-4" /> },
    { id: "dark", label: "Dark", icon: <Moon className="w-4 h-4" /> },
    { id: "system", label: "System", icon: <Monitor className="w-4 h-4" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Appearance settings"
      onClick={onClose}
    >
      <div
        className="liquid-glass w-full max-w-xl rounded-2xl p-6 text-slate-900 dark:text-slate-100 transition-all duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-900/10 dark:border-white/10">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Appearance &amp; Theme</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Applies to the home workspace. Exam screens always follow official NTA / TCS iON styling.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close appearance settings"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* Display Mode */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Display Mode
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-900/8 dark:bg-white/8">
              {modes.map((m) => {
                const active = settings.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChange({ ...settings, mode: m.id })}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {m.icon}
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wallpaper Picker */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Desktop Wallpaper
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {WALLPAPERS.map((wp) => {
                const selected = settings.wallpaper === wp.id;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...settings,
                        wallpaper: wp.id,
                      })
                    }
                    className={`group relative text-left rounded-xl overflow-hidden border-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      selected
                        ? "border-blue-600 dark:border-blue-400 shadow-md"
                        : "border-transparent hover:border-slate-400/50 dark:hover:border-white/30"
                    }`}
                  >
                    <div className="aspect-[16/10] w-full bg-slate-200 dark:bg-slate-800 relative overflow-hidden">
                      <img
                        src={wp.url}
                        alt={wp.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      {selected && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <div className="px-2 py-1.5 text-[11px] font-medium bg-white/80 dark:bg-slate-900/80 text-slate-800 dark:text-slate-200 truncate">
                      {wp.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accent Color */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Accent Tint
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENTS.map((acc) => {
                const selected = settings.accent === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => onChange({ ...settings, accent: acc.id })}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer whitespace-nowrap ${
                      selected
                        ? "border-slate-900 dark:border-white bg-white/80 dark:bg-slate-800 text-slate-900 dark:text-white"
                        : "border-slate-900/10 dark:border-white/15 bg-white/40 dark:bg-slate-900/40 text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/70"
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: acc.hex }}
                    />
                    <span>{acc.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Glass Blur Slider */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="glass-blur-slider"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Glass Translucency (Blur)
              </label>
              <span className="font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                {settings.glassBlur}px
              </span>
            </div>
            <input
              id="glass-blur-slider"
              type="range"
              min={8}
              max={40}
              step={2}
              value={settings.glassBlur}
              onChange={(e) =>
                onChange({ ...settings, glassBlur: Number(e.target.value) })
              }
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          {/* Timer Sound Cue */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-900/10 dark:border-white/10">
            <div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Timer Warning Chime
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">
                Subtle beep at 15 minutes and 5 minutes remaining
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.soundCue}
              onClick={() => onChange({ ...settings, soundCue: !settings.soundCue })}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                settings.soundCue ? "bg-blue-600" : "bg-slate-400/60 dark:bg-slate-600"
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.soundCue ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
