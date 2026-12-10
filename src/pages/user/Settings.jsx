import { useState, useEffect, useMemo } from "react";
import { User, Lock, Bell, Calendar, BookOpen, Timer, Moon, Check } from "lucide-react";
import MemberAvatar from "@/components/groups/MemberAvatar";
import { useAuthStore } from "@/lib/authStore";
import {
  changePassword as changePasswordAPI,
  getMe,
  getPreferences,
  updateMe,
  updatePreferences,
} from "@/services/userService";
import {
  useBlockedSlotsQuery,
  useBlockedSlotsMutation,
} from "@/hooks/queries/user";
import { toast } from "sonner";
import {
  COLOR_THEMES,
  getColorTheme,
  isDarkMode,
  setColorTheme,
  setDarkMode,
} from "@/lib/theme";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hours = Array.from({ length: 24 }, (_, i) => i);

export default function Settings() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const [darkMode, setDarkModeState] = useState(isDarkMode);
  const handleToggleDarkMode = () => {
    setDarkMode(!darkMode);
    setDarkModeState(!darkMode);
  };

  const [colorTheme, setColorThemeState] = useState(getColorTheme);
  const handleSelectColorTheme = (id) => {
    setColorTheme(id);
    setColorThemeState(id);
  };

  const [blockMode, setBlockMode] = useState("block");
  const [loading, setLoading] = useState(true);
  const {
    blockedSlots,
    isLoading: blockedSlotsLoading,
    refetch: refetchBlockedSlots,
  } = useBlockedSlotsQuery();
  const replaceBlockedSlotsMutation = useBlockedSlotsMutation();

  const [displayName, setDisplayName] = useState(user?.fullName || "");
  // Profile photo: a picked file waits for Save; removing shows the name's initials.
  const [avatarFile, setAvatarFile] = useState(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const avatarPreview = useMemo(() => (avatarFile ? URL.createObjectURL(avatarFile) : null), [avatarFile]);
  useEffect(() => () => avatarPreview && URL.revokeObjectURL(avatarPreview), [avatarPreview]);
  const shownAvatarUrl = avatarPreview ?? (removeAvatar ? null : user?.avatarUrl ?? null);

  const pickAvatar = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      toast.error("Choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("The image must be 5 MB or smaller.");
      return;
    }
    setAvatarFile(file);
    setRemoveAvatar(false);
  };
  const [email, setEmail] = useState(user?.email || "");

  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");

  const [notificationSettings, setNotificationSettings] = useState({
    taskReminders: true,
    sessionReminders: true,
    deadlineAlerts: true,
  });
  const [maxStudyHoursPerDay, setMaxStudyHoursPerDay] = useState(4);
  const [maxStudyHoursError, setMaxStudyHoursError] = useState("");
  const [savingPlannerPrefs, setSavingPlannerPrefs] = useState(false);
  const [pomodoroDuration, setPomodoroDuration] = useState(25);
  const [pomodoroDurationError, setPomodoroDurationError] = useState("");
  const [savingFocusPrefs, setSavingFocusPrefs] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadSettings = async () => {
      setLoading(true);
      try {
        const [profileRes, prefsRes] = await Promise.all([
          getMe(),
          getPreferences(),
        ]);

        // Ignore stale responses after unmount / StrictMode remount / newer save
        if (cancelled) return;

        if (profileRes.success) {
          setDisplayName(profileRes.data.fullName || "");
          setEmail(profileRes.data.email || "");
          setUser(profileRes.data);
        } else {
          toast.error(profileRes.message);
        }

        if (prefsRes.success) {
          setNotificationSettings(
            prefsRes.data.notifications || {
              taskReminders: true,
              sessionReminders: true,
              deadlineAlerts: true,
            },
          );
          setMaxStudyHoursPerDay(prefsRes.data.maxStudyHoursPerDay ?? 4);
          setMaxStudyHoursError("");
          setPomodoroDuration(prefsRes.data.pomodoroDuration ?? 25);
          setPomodoroDurationError("");
        } else {
          toast.error(prefsRes.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadSettings();

    return () => {
      cancelled = true;
    };
  }, [setUser]);

  const isBlocked = (day, hour) =>
    blockedSlots.some((s) => s.day === day && s.hour === hour);

  const persistBlockedSlots = async (nextSlots) => {
    try {
      await replaceBlockedSlotsMutation.mutateAsync(nextSlots);
      return true;
    } catch (e) {
      toast.error(e.message || "Failed to update blocked slots");
      refetchBlockedSlots();
      return false;
    }
  };

  const handleSlotClick = async (day, hour) => {
    const blocked = isBlocked(day, hour);
    let nextSlots;

    if (blockMode === "block" && !blocked) {
      nextSlots = [...blockedSlots, { day, hour }];
    } else if (blockMode === "unblock" && blocked) {
      nextSlots = blockedSlots.filter(
        (s) => !(s.day === day && s.hour === hour),
      );
    } else {
      return;
    }

    const ok = await persistBlockedSlots(nextSlots);
    if (ok) {
      toast.success(blocked ? "Time unblocked" : "Time blocked successfully");
    }
  };

  const handleSaveProfile = async () => {
    if (!displayName.trim()) {
      toast.error("Display name is required");
      return;
    }

    const result = await updateMe({
      fullName: displayName.trim(),
      ...(avatarFile ? { avatarFile } : removeAvatar ? { avatarUrl: "" } : {}),
    });

    if (result.success) {
      setUser(result.data);
      setDisplayName(result.data.fullName || "");
      setEmail(result.data.email || "");
      setAvatarFile(null);
      setRemoveAvatar(false);
      toast.success("Profile updated!");
    } else {
      toast.error(result.message);
    }
  };

  const handleChangePassword = async () => {
    if (!oldPw || !newPw || !confirmPw) {
      toast.error("Please fill in all password fields");
      return;
    }

    if (newPw !== confirmPw) {
      toast.error("Passwords do not match");
      return;
    }

    if (newPw.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }

    if (oldPw === newPw) {
      toast.error("New password must be different from old password");
      return;
    }

    const result = await changePasswordAPI({
      currentPassword: oldPw,
      newPassword: newPw,
      confirmPassword: confirmPw,
    });

    if (result.success) {
      setOldPw("");
      setNewPw("");
      setConfirmPw("");
      toast.success("Password changed successfully!");
    } else {
      toast.error(result.message);
    }
  };

  const validateMaxStudyHours = (value) => {
    if (value === "" || value == null || Number.isNaN(Number(value))) {
      return "Please enter the maximum study hours per day.";
    }
    const hours = Number(value);
    if (hours < 1) {
      return "The minimum study hours per day is 1 hour.";
    }
    if (hours > 12) {
      return "The maximum study hours per day is 12 hours.";
    }
    return "";
  };

  const handleMaxStudyHoursChange = (rawValue) => {
    setMaxStudyHoursPerDay(rawValue);
    if (rawValue === "" || rawValue == null) {
      setMaxStudyHoursError("Please enter the maximum study hours per day.");
      return;
    }
    setMaxStudyHoursError(validateMaxStudyHours(rawValue));
  };

  const handleSavePlannerPreferences = async () => {
    const error = validateMaxStudyHours(maxStudyHoursPerDay);
    if (error) {
      setMaxStudyHoursError(error);
      toast.error(error);
      return;
    }

    setSavingPlannerPrefs(true);
    const result = await updatePreferences({
      maxStudyHoursPerDay: Number(maxStudyHoursPerDay),
    });
    setSavingPlannerPrefs(false);

    if (result.success) {
      setMaxStudyHoursPerDay(result.data.maxStudyHoursPerDay ?? 4);
      setMaxStudyHoursError("");
      toast.success("Study scheduler settings saved successfully!");
    } else {
      toast.error(result.message);
    }
  };

  const validatePomodoroDuration = (value) => {
    if (value === "" || value == null || Number.isNaN(Number(value))) {
      return "Please enter a focus session duration.";
    }
    const minutes = Number(value);
    if (minutes < 1) {
      return "The minimum focus duration is 1 minute.";
    }
    if (minutes > 180) {
      return "The maximum focus duration is 180 minutes.";
    }
    return "";
  };

  const handlePomodoroDurationChange = (rawValue) => {
    setPomodoroDuration(rawValue);
    if (rawValue === "" || rawValue == null) {
      setPomodoroDurationError("Please enter a focus session duration.");
      return;
    }
    setPomodoroDurationError(validatePomodoroDuration(rawValue));
  };

  const handleSaveFocusPreferences = async () => {
    const error = validatePomodoroDuration(pomodoroDuration);
    if (error) {
      setPomodoroDurationError(error);
      toast.error(error);
      return;
    }

    setSavingFocusPrefs(true);
    const result = await updatePreferences({
      pomodoroDuration: Number(pomodoroDuration),
    });
    setSavingFocusPrefs(false);

    if (result.success) {
      setPomodoroDuration(result.data.pomodoroDuration ?? 25);
      setPomodoroDurationError("");
      toast.success("Focus timer settings saved successfully!");
    } else {
      toast.error(result.message);
    }
  };

  const handleToggleNotification = async (key) => {
    const updated = {
      ...notificationSettings,
      [key]: !notificationSettings[key],
    };

    const result = await updatePreferences({ notifications: { [key]: updated[key] } });

    if (result.success) {
      setNotificationSettings(result.data.notifications);
    } else {
      toast.error(result.message);
    }
  };

  if (loading || blockedSlotsLoading) {
    return (
      <div className="max-w-4xl mx-auto p-8 text-center text-muted-foreground">
        Loading settings…
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your profile and preferences
        </p>
      </div>

      {/* Profile */}
      <div className="bg-card rounded-2xl p-5 shadow-soft">
        <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
          <User className="h-4 w-4 text-primary" strokeWidth={1.5} /> Profile
        </h2>
        <div className="flex items-center gap-4 mb-4">
          <MemberAvatar
            user={{ fullName: displayName || user?.fullName, avatarUrl: shownAvatarUrl }}
            size="lg"
            className="ring-2 ring-secondary"
          />
          <div className="min-w-0">
            <p className="font-medium text-foreground">
              {user?.fullName || displayName || "Study Beaver"}
            </p>
            <p className="text-sm text-muted-foreground">
              {user?.email || email}
            </p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs font-medium">
              <label className="cursor-pointer text-primary hover:underline">
                {shownAvatarUrl ? "Change photo" : "Upload photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={pickAvatar}
                />
              </label>
              {shownAvatarUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setAvatarFile(null);
                    setRemoveAvatar(Boolean(user?.avatarUrl));
                  }}
                  className="text-muted-foreground hover:text-destructive"
                >
                  Remove photo
                </button>
              )}
              {(avatarFile || removeAvatar) && (
                <span className="text-muted-foreground">Click Save Profile to apply</span>
              )}
            </div>
          </div>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">
              Display Name
            </label>
            <input
              className="mt-1 w-full h-10 rounded-xl bg-background px-4 text-sm text-foreground border border-border focus:ring-2 focus:ring-primary/20 outline-none"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">
              Email
            </label>
            <input
              className="mt-1 w-full h-10 rounded-xl bg-muted px-4 text-sm text-muted-foreground border border-border opacity-70 cursor-not-allowed"
              value={email}
              disabled
            />
          </div>
          <button
            onClick={handleSaveProfile}
            className="h-10 px-5 rounded-full bg-primary text-primary-foreground font-medium text-sm hover:scale-[1.01] transition-transform"
          >
            Save Profile
          </button>
        </div>
      </div>

      {/* Security */}
      <div className="bg-card rounded-2xl p-5 shadow-soft">
        <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
          <Lock className="h-4 w-4 text-primary" strokeWidth={1.5} /> Change
          Password
        </h2>
        <div className="space-y-3">
          <input
            type="password"
            placeholder="Current password"
            value={oldPw}
            onChange={(e) => setOldPw(e.target.value)}
            className="w-full h-10 rounded-xl bg-background px-4 text-sm text-foreground border border-border focus:ring-2 focus:ring-primary/20 outline-none"
          />
          <input
            type="password"
            placeholder="New password"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            className="w-full h-10 rounded-xl bg-background px-4 text-sm text-foreground border border-border focus:ring-2 focus:ring-primary/20 outline-none"
          />
          <input
            type="password"
            placeholder="Confirm new password"
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
            className="w-full h-10 rounded-xl bg-background px-4 text-sm text-foreground border border-border focus:ring-2 focus:ring-primary/20 outline-none"
          />
          <button
            onClick={handleChangePassword}
            className="h-10 px-5 rounded-full bg-secondary text-secondary-foreground font-medium text-sm hover:bg-secondary/80 transition-colors"
          >
            Change Password
          </button>
        </div>
      </div>

      {/* Appearance */}
      <div className="bg-card rounded-2xl p-5 shadow-soft">
        <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
          <Moon className="h-4 w-4 text-primary" strokeWidth={1.5} /> Appearance
        </h2>
        <div className="space-y-4">
          <ToggleSwitch
            label="Dark mode"
            value={darkMode}
            onChange={handleToggleDarkMode}
          />
          <div>
            <p className="text-sm text-foreground mb-2">Theme color</p>
            <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Theme color">
              {COLOR_THEMES.map((theme) => {
                const selected = colorTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => handleSelectColorTheme(theme.id)}
                    className={`flex items-center gap-2 h-9 pl-1.5 pr-3 rounded-full border text-sm transition-colors ${
                      selected
                        ? "border-primary bg-primary/10 text-foreground font-medium"
                        : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span
                      className="h-6 w-6 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: theme.swatch }}
                    >
                      {selected ? <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} /> : null}
                    </span>
                    {theme.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Notifications */}
      <div className="bg-card rounded-2xl p-5 shadow-soft">
        <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
          <Bell className="h-4 w-4 text-primary" strokeWidth={1.5} />{" "}
          Notifications
        </h2>
        <div className="space-y-3">
          <ToggleSwitch
            label="Study reminders"
            value={notificationSettings.taskReminders ?? true}
            onChange={() => handleToggleNotification("taskReminders")}
          />
          <ToggleSwitch
            label="Deadline alerts"
            value={notificationSettings.deadlineAlerts ?? true}
            onChange={() => handleToggleNotification("deadlineAlerts")}
          />
          <ToggleSwitch
            label="AI suggestions"
            value={notificationSettings.sessionReminders ?? true}
            onChange={() => handleToggleNotification("sessionReminders")}
          />
        </div>
      </div>

      {/* Focus Timer */}
      <div className="bg-card rounded-2xl p-5 shadow-soft">
        <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
          <Timer className="h-4 w-4 text-primary" strokeWidth={1.5} /> Focus Timer
        </h2>
        <div className="space-y-3">
          <div>
            <label
              htmlFor="pomodoro-duration"
              className="text-sm font-medium text-foreground"
            >
              Default Focus Duration
            </label>
            <p className="text-xs text-muted-foreground mt-1 mb-2">
              Used as the default work length when you start a new focus session.
            </p>
            <div className="flex items-center gap-2">
              <input
                id="pomodoro-duration"
                type="number"
                min={1}
                max={180}
                step={1}
                value={pomodoroDuration}
                onChange={(e) => handlePomodoroDurationChange(e.target.value)}
                className={`w-24 h-10 rounded-xl bg-background px-3 text-sm text-foreground border focus:ring-2 focus:ring-primary/20 outline-none ${
                  pomodoroDurationError ? "border-destructive" : "border-border"
                }`}
              />
              <span className="text-sm text-muted-foreground">minutes</span>
            </div>
            {pomodoroDurationError ? (
              <p className="text-xs text-destructive mt-1">{pomodoroDurationError}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleSaveFocusPreferences}
            disabled={savingFocusPrefs || Boolean(pomodoroDurationError)}
            className="h-10 px-5 rounded-full bg-primary text-primary-foreground font-medium text-sm hover:scale-[1.01] transition-transform disabled:opacity-50"
          >
            {savingFocusPrefs ? "Saving…" : "Save Preferences"}
          </button>
        </div>
      </div>

      {/* Planner */}
      <div className="bg-card rounded-2xl p-5 shadow-soft">
        <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary" strokeWidth={1.5} /> Study Scheduler
        </h2>
        <div className="space-y-3">
          <div>
            <label
              htmlFor="max-study-hours-per-day"
              className="text-sm font-medium text-foreground"
            >
              Max Study Hours Per Day
            </label>
            <p className="text-xs text-muted-foreground mt-1 mb-2">
              This limit is applied when StudyLoopi schedules study time from subjects,
              projects or uploaded materials.
            </p>
            <div className="flex items-center gap-2">
              <input
                id="max-study-hours-per-day"
                type="number"
                min={1}
                max={12}
                step={0.5}
                value={maxStudyHoursPerDay}
                onChange={(e) => handleMaxStudyHoursChange(e.target.value)}
                className={`w-24 h-10 rounded-xl bg-background px-3 text-sm text-foreground border focus:ring-2 focus:ring-primary/20 outline-none ${
                  maxStudyHoursError ? "border-destructive" : "border-border"
                }`}
              />
              <span className="text-sm text-muted-foreground">hour/day</span>
            </div>
            {maxStudyHoursError ? (
              <p className="text-xs text-destructive mt-1">{maxStudyHoursError}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleSavePlannerPreferences}
            disabled={savingPlannerPrefs || Boolean(maxStudyHoursError)}
            className="h-10 px-5 rounded-full bg-primary text-primary-foreground font-medium text-sm hover:scale-[1.01] transition-transform disabled:opacity-50"
          >
            {savingPlannerPrefs ? "Saving…" : "Save Preferences"}
          </button>
        </div>
      </div>

      {/* Weekly Availability Scheduler */}
      <div className="bg-card rounded-2xl p-5 shadow-soft">
        <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
          <Calendar className="h-4 w-4 text-primary" strokeWidth={1.5} /> Weekly
          Availability Scheduler
        </h2>
        <p className="text-xs text-muted-foreground mb-3">
          Block times when you're unavailable.
        </p>
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setBlockMode("block")}
            className={`h-8 px-4 rounded-full text-xs font-medium transition-colors ${blockMode === "block" ? "bg-destructive text-destructive-foreground" : "bg-secondary text-secondary-foreground"}`}
          >
            Block Time
          </button>
          <button
            onClick={() => setBlockMode("unblock")}
            className={`h-8 px-4 rounded-full text-xs font-medium transition-colors ${blockMode === "unblock" ? "bg-accent text-accent-foreground" : "bg-secondary text-secondary-foreground"}`}
          >
            Unblock Time
          </button>
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[600px]">
            <div className="grid grid-cols-[50px_repeat(7,1fr)] gap-px">
              <div />
              {days.map((d) => (
                <div
                  key={d}
                  className="text-center text-[10px] uppercase tracking-widest font-bold text-muted-foreground py-1"
                >
                  {d}
                </div>
              ))}
              {hours
                .filter((h) => h >= 6 && h <= 22)
                .map((hour) => (
                  <div key={hour} className="contents">
                    <div className="text-[10px] text-muted-foreground font-medium text-right pr-2 py-1">
                      {hour}:00
                    </div>
                    {days.map((day) => {
                      const blocked = isBlocked(day, hour);
                      return (
                        <button
                          key={`${day}-${hour}`}
                          type="button"
                          onClick={() => handleSlotClick(day, hour)}
                          className={`h-6 rounded-sm border transition-colors ${
                            blocked
                              ? "bg-destructive/20 border-destructive/30 hover:bg-destructive/30"
                              : "bg-background/60 border-border/30 hover:bg-secondary/40"
                          }`}
                        />
                      );
                    })}
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ToggleSwitch({ label, value = true, onChange }) {
  return (
    <label className="flex items-center justify-between cursor-pointer">
      <span className="text-sm text-foreground">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        onClick={() => {
          onChange();
        }}
        className={`relative w-10 h-6 rounded-full transition-colors ${value ? "bg-primary" : "bg-secondary"}`}
      >
        <div
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-primary-foreground shadow transition-transform ${value ? "translate-x-4 left-0.5" : "left-0.5 translate-x-0"}`}
        />
      </button>
    </label>
  );
}
