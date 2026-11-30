import { useState } from "react";
import {
  Aperture,
  Camera,
  ChevronDown,
  ChevronUp,
  Film,
  Layers,
  RotateCcw,
  SunMedium,
  UserCheck,
  Wand2,
} from "lucide-react";
import {
  COLOR_GRADE_PRESETS,
  FRAMING_PRESETS,
  getColorGradePresetById,
  getFramingPresetById,
  getLensPresetById,
  getLightingPresetById,
  getPosePresetById,
  getTextureFinishPresetById,
  LENS_PRESETS,
  LIGHTING_PRESETS,
  POSE_PRESETS,
  QUICK_DIRECTOR_RECIPES,
  TEXTURE_FINISH_PRESETS,
  type QuickDirectorRecipe,
} from "@/lib/cinematography-presets";

interface CinematographySelectorProps {
  lensId: string;
  lightingId: string;
  framingId?: string;
  poseId?: string;
  colorGradeId?: string;
  finishId?: string;
  onChangeLens: (lensId: string) => void;
  onChangeLighting: (lightingId: string) => void;
  onChangeFraming?: (framingId: string) => void;
  onChangePose?: (poseId: string) => void;
  onChangeColorGrade?: (colorGradeId: string) => void;
  onChangeFinish?: (finishId: string) => void;
  onApplyRecipe?: (recipe: QuickDirectorRecipe) => void;
  onResetAll?: () => void;
  onBakeIntoPrompt?: () => void;
}

export default function CinematographySelector({
  lensId,
  lightingId,
  framingId = "none",
  poseId = "none",
  colorGradeId = "none",
  finishId = "none",
  onChangeLens,
  onChangeLighting,
  onChangeFraming,
  onChangePose,
  onChangeColorGrade,
  onChangeFinish,
  onApplyRecipe,
  onResetAll,
  onBakeIntoPrompt,
}: CinematographySelectorProps) {
  const hasExtendedControls = Boolean(
    onChangeFraming || onChangePose || onChangeColorGrade || onChangeFinish,
  );
  const [showExtended, setShowExtended] = useState<boolean>(hasExtendedControls);

  const activeLens = getLensPresetById(lensId);
  const activeLighting = getLightingPresetById(lightingId);
  const activeFraming = getFramingPresetById(framingId);
  const activePose = getPosePresetById(poseId);
  const activeColorGrade = getColorGradePresetById(colorGradeId);
  const activeFinish = getTextureFinishPresetById(finishId);

  const activeBadges = [
    activeFraming.id !== "none" ? activeFraming.badge : "",
    activePose.id !== "none" ? activePose.badge : "",
    activeLens.id !== "none" ? activeLens.focalBadge : "",
    activeLighting.id !== "none" ? activeLighting.moodBadge : "",
    activeColorGrade.id !== "none" ? activeColorGrade.badge : "",
    activeFinish.id !== "none" ? activeFinish.badge : "",
  ].filter(Boolean);

  const hasSelection = activeBadges.length > 0;

  const isRecipeActive = (r: QuickDirectorRecipe) =>
    r.lensId === lensId &&
    r.lightingId === lightingId &&
    r.framingId === framingId &&
    r.poseId === poseId &&
    r.colorGradeId === colorGradeId &&
    r.finishId === finishId;

  const handleSelectRecipe = (recipe: QuickDirectorRecipe) => {
    if (onApplyRecipe) {
      onApplyRecipe(recipe);
      return;
    }
    onChangeLens(recipe.lensId);
    onChangeLighting(recipe.lightingId);
    onChangeFraming?.(recipe.framingId);
    onChangePose?.(recipe.poseId);
    onChangeColorGrade?.(recipe.colorGradeId);
    onChangeFinish?.(recipe.finishId);
  };

  const handleReset = () => {
    if (onResetAll) {
      onResetAll();
      return;
    }
    onChangeLens("none");
    onChangeLighting("none");
    onChangeFraming?.("none");
    onChangePose?.("none");
    onChangeColorGrade?.("none");
    onChangeFinish?.("none");
  };

  return (
    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
          <Aperture className="w-3.5 h-3.5 text-indigo-400" />
          <span>مخرج الإضاءة والعدسات والإخراج</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {hasSelection && (
            <button
              type="button"
              onClick={handleReset}
              className="text-[11px] font-medium text-slate-400 hover:text-slate-200 flex items-center gap-1 transition whitespace-nowrap cursor-pointer"
              title="إرجاع كافة إعدادات الإخراج للافتراضي"
            >
              <RotateCcw className="w-3 h-3" />
              <span>ضبط</span>
            </button>
          )}
          {hasSelection && onBakeIntoPrompt && (
            <button
              type="button"
              onClick={onBakeIntoPrompt}
              className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-1 transition whitespace-nowrap cursor-pointer"
              title="إدراج جميع إعدادات الإخراج مباشرة داخل نص البرومبت"
            >
              <Wand2 className="w-3 h-3" />
              <span>دمج في النص</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Studio Director Recipes */}
      {hasExtendedControls && (
        <div className="space-y-1.5" dir="rtl">
          <span className="block text-[11px] text-slate-400">قوالب إخراج سريعة جاهزة</span>
          <div className="grid grid-cols-2 gap-1.5">
            {QUICK_DIRECTOR_RECIPES.map((recipe) => {
              const active = isRecipeActive(recipe);
              return (
                <button
                  key={recipe.id}
                  type="button"
                  onClick={() => handleSelectRecipe(recipe)}
                  title={recipe.descriptionAr}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-right border transition truncate cursor-pointer ${
                    active
                      ? "bg-indigo-600/25 border-indigo-500 text-indigo-100"
                      : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white"
                  }`}
                >
                  {recipe.labelAr}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Primary Lens & Lighting */}
      <div className="space-y-2.5">
        <div>
          <label className="text-[11px] text-slate-400 mb-1 flex items-center justify-between">
            <span className="flex items-center gap-1">
              <Aperture className="w-3 h-3 text-indigo-400" />
              <span>العدسة والبُعد البؤري (Lens)</span>
            </span>
            <span className="font-mono text-[10px] text-slate-500">{activeLens.focalBadge}</span>
          </label>
          <select
            value={lensId}
            onChange={(e) => onChangeLens(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
          >
            {LENS_PRESETS.map((lens) => (
              <option key={lens.id} value={lens.id}>
                {lens.labelAr}
              </option>
            ))}
          </select>
          {activeLens.id !== "none" && (
            <p className="mt-1 text-[11px] text-slate-400 leading-snug">
              {activeLens.descriptionAr}
            </p>
          )}
        </div>

        <div>
          <label className="text-[11px] text-slate-400 mb-1 flex items-center justify-between">
            <span className="flex items-center gap-1">
              <SunMedium className="w-3 h-3 text-amber-400" />
              <span>توزيع الإضاءة (Lighting)</span>
            </span>
            <span className="font-mono text-[10px] text-slate-500">{activeLighting.moodBadge}</span>
          </label>
          <select
            value={lightingId}
            onChange={(e) => onChangeLighting(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
          >
            {LIGHTING_PRESETS.map((lt) => (
              <option key={lt.id} value={lt.id}>
                {lt.labelAr}
              </option>
            ))}
          </select>
          {activeLighting.id !== "none" && (
            <p className="mt-1 text-[11px] text-slate-400 leading-snug">
              {activeLighting.descriptionAr}
            </p>
          )}
        </div>
      </div>

      {/* Extended Director Controls: Camera Angle, Pose, Film Color Grade, Realism/Environment */}
      {hasExtendedControls && (
        <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
          <button
            type="button"
            onClick={() => setShowExtended((prev) => !prev)}
            className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-300 hover:text-white transition cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              <span>توجيه الكادر، الوضعية، الألوان والواقعية</span>
            </span>
            {showExtended ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>

          {showExtended && (
            <div className="space-y-2.5">
              {onChangeFraming && (
                <div>
                  <label className="text-[11px] text-slate-400 mb-1 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Camera className="w-3 h-3 text-cyan-400" />
                      <span>زاوية التصوير والكادر (Framing)</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {activeFraming.badge}
                    </span>
                  </label>
                  <select
                    value={framingId}
                    onChange={(e) => onChangeFraming(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    {FRAMING_PRESETS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.labelAr}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {onChangePose && (
                <div>
                  <label className="text-[11px] text-slate-400 mb-1 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <UserCheck className="w-3 h-3 text-emerald-400" />
                      <span>الوضعية والتعبير (Pose)</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">{activePose.badge}</span>
                  </label>
                  <select
                    value={poseId}
                    onChange={(e) => onChangePose(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    {POSE_PRESETS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.labelAr}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {onChangeColorGrade && (
                <div>
                  <label className="text-[11px] text-slate-400 mb-1 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Film className="w-3 h-3 text-rose-400" />
                      <span>تدرج الألوان ونوع الفيلم (Color Grade)</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {activeColorGrade.badge}
                    </span>
                  </label>
                  <select
                    value={colorGradeId}
                    onChange={(e) => onChangeColorGrade(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    {COLOR_GRADE_PRESETS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.labelAr}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {onChangeFinish && (
                <div>
                  <label className="text-[11px] text-slate-400 mb-1 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Wand2 className="w-3 h-3 text-amber-300" />
                      <span>الواقعية والبيئة والخامات (Set & Skin)</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {activeFinish.badge}
                    </span>
                  </label>
                  <select
                    value={finishId}
                    onChange={(e) => onChangeFinish(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    {TEXTURE_FINISH_PRESETS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.labelAr}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {hasSelection && (
        <div className="pt-2 border-t border-slate-800/80 text-[10px] font-mono text-indigo-300/90 leading-relaxed">
          {activeBadges.join(" · ")} — يُطبق تلقائياً عند التوليد
        </div>
      )}
    </div>
  );
}
