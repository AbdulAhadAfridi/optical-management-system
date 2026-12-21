"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Lock, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrency } from "@/components/providers/currency-provider";
import { getSettings, updateSettings } from "@/lib/actions/settings";
import { changePassword } from "@/lib/actions/password";
import { CURRENCIES, DEFAULT_CURRENCY, getCurrencyMeta } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";

export default function SettingsPage() {
  const router = useRouter();
  const { setCurrency } = useCurrency();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const [customMode, setCustomMode] = useState(false);

  useEffect(() => {
    async function load() {
      const res = await getSettings();
      if (res.success) {
        const data = res.data;
        const code = (data.currency || DEFAULT_CURRENCY).trim().toUpperCase();
        const isPreset = CURRENCIES.some((c) => c.code === code);
        setCustomMode(!isPreset);
        setSettings(data);
      }
      setLoading(false);
    }
    load();
  }, []);

  const set = (key: string, value: string) => setSettings(s => ({ ...s, [key]: value }));

  const currentCurrencyCode = (settings.currency || DEFAULT_CURRENCY).trim().toUpperCase();
  const isPresetCurrency = !customMode && CURRENCIES.some((c) => c.code === currentCurrencyCode);
  const currencySelectValue = isPresetCurrency ? currentCurrencyCode : "CUSTOM";
  const resolvedCurrencyMeta = getCurrencyMeta(settings.currency, settings.currency_symbol);

  async function handleSave() {
    setSaving(true);
    const meta = getCurrencyMeta(settings.currency, settings.currency_symbol);
    const payload = {
      ...settings,
      currency: meta.code,
      currency_symbol: meta.symbol,
    };
    const res = await updateSettings(payload);
    if (res.success) {
      setSettings(payload);
      setCurrency(meta.code, meta.symbol);
      router.refresh();
      toast.success("Settings saved successfully!");
    } else {
      toast.error(res.error);
    }
    setSaving(false);
  }

  if (loading) {
    return (
      <div className="space-y-6 max-w-3xl">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage your shop settings</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Shop Information</CardTitle>
          <CardDescription>Basic details about your optical shop</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Shop Name</Label>
              <Input value={settings.shop_name || ""} onChange={e => set("shop_name", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input value={settings.shop_phone || ""} onChange={e => set("shop_phone", e.target.value)} placeholder="Shop phone" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>WhatsApp</Label>
              <Input value={settings.shop_whatsapp || ""} onChange={e => set("shop_whatsapp", e.target.value)} placeholder="WhatsApp number" />
            </div>
            <div className="space-y-2">
              <Label>Currency</Label>
              <div className="flex gap-2">
                <Select
                  value={currencySelectValue}
                  onValueChange={(value) => {
                    if (value === "CUSTOM") {
                      setCustomMode(true);
                      if (CURRENCIES.some((c) => c.code === currentCurrencyCode)) {
                        setSettings((s) => ({
                          ...s,
                          currency: "",
                          currency_symbol: "",
                        }));
                      }
                    } else {
                      const preset = CURRENCIES.find((c) => c.code === value);
                      setCustomMode(false);
                      setSettings((s) => ({
                        ...s,
                        currency: value,
                        currency_symbol: preset?.symbol || value,
                      }));
                    }
                  }}
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.code} ({c.symbol}) — {c.name}
                      </SelectItem>
                    ))}
                    <SelectItem value="CUSTOM">Custom Currency</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  className="w-24 text-center"
                  value={settings.currency_symbol ?? resolvedCurrencyMeta.symbol}
                  onChange={(e) => set("currency_symbol", e.target.value)}
                  placeholder="Symbol"
                  maxLength={10}
                  aria-label="Currency Symbol"
                />
              </div>
              {currencySelectValue === "CUSTOM" && (
                <Input
                  value={settings.currency || ""}
                  onChange={(e) => set("currency", e.target.value.toUpperCase())}
                  placeholder="Currency code (e.g. BDT, SGD)"
                  maxLength={10}
                  aria-label="Custom Currency Code"
                />
              )}
              <p className="text-xs text-muted-foreground">
                Preview: <span className="font-medium text-foreground">{formatCurrency(1250, settings.currency_symbol || resolvedCurrencyMeta.symbol)}</span>
              </p>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Address</Label>
            <Input value={settings.shop_address || ""} onChange={e => set("shop_address", e.target.value)} placeholder="Shop address" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invoice Settings</CardTitle>
          <CardDescription>Customize your invoice prefixes</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Invoice Prefix</Label>
              <Input value={settings.invoice_prefix || ""} onChange={e => set("invoice_prefix", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Order Number Prefix</Label>
              <Input value={settings.order_prefix || ""} onChange={e => set("order_prefix", e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Security — Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><Lock className="w-4 h-4" /> Security</CardTitle>
          <CardDescription>Change your admin login password</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Current Password</Label>
            <div className="relative">
              <Input
                type={showCurrent ? "text" : "password"}
                value={currentPw}
                onChange={e => setCurrentPw(e.target.value)}
                placeholder="Enter current password"
              />
              <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" onClick={() => setShowCurrent(!showCurrent)}>
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>New Password</Label>
              <div className="relative">
                <Input
                  type={showNew ? "text" : "password"}
                  value={newPw}
                  onChange={e => setNewPw(e.target.value)}
                  placeholder="Min 6 characters"
                />
                <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" onClick={() => setShowNew(!showNew)}>
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Confirm New Password</Label>
              <Input
                type={showNew ? "text" : "password"}
                value={confirmPw}
                onChange={e => setConfirmPw(e.target.value)}
                placeholder="Re-enter new password"
              />
            </div>
          </div>
          {confirmPw && newPw !== confirmPw && (
            <p className="text-xs text-destructive">Passwords do not match</p>
          )}
          <div className="flex justify-end">
            <Button
              variant="outline"
              disabled={savingPw || !currentPw || !newPw || !confirmPw || newPw !== confirmPw}
              onClick={async () => {
                setSavingPw(true);
                const res = await changePassword({ currentPassword: currentPw, newPassword: newPw });
                if (res.success) {
                  toast.success("Password changed successfully!");
                  setCurrentPw(""); setNewPw(""); setConfirmPw("");
                } else {
                  toast.error(res.error);
                }
                setSavingPw(false);
              }}
              className="gap-2"
            >
              {savingPw ? <><span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" /> Updating...</> : <><Lock className="w-4 h-4" /> Change Password</>}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving...</> : <><Save className="w-4 h-4" /> Save Settings</>}
        </Button>
      </div>
    </div>
  );
}
