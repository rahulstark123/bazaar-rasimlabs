"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { BellRing } from "lucide-react";
import { orderPath } from "@/components/app/orders/order-parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { appText } from "@/data/content";
import { formatPaise } from "@/lib/money";

const { webOrders: text } = appText;
const SOUND_KEY = "bazaar-order-sound";
const CHANGED = "bazaar-sound-changed";
const RING_AGAIN_MS = 20_000;

let audio: AudioContext | null = null;

/** A two-note shop bell. Browsers stay silent until the owner has tapped the page once. */
function ring() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const start = audio.currentTime + 0.05;
    [880, 660, 880, 660].forEach((pitch, position) => {
      const note = audio!.createOscillator();
      const volume = audio!.createGain();
      const at = start + position * 0.28;
      note.frequency.value = pitch;
      volume.gain.setValueAtTime(0.35, at);
      volume.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
      note.connect(volume).connect(audio!.destination);
      note.start(at);
      note.stop(at + 0.5);
    });
  } catch {
    // No sound on this device. The card on the screen still shows.
  }
}

const follow = (onChange: () => void) => {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
};
const isSoundOn = () => {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
};
const useSound = () => useSyncExternalStore(follow, isSoundOn, () => true);

export function SoundSwitch() {
  const on = useSound();
  const { say } = useStore();
  return (
    <div className="flex items-center justify-between gap-5 py-2.5">
      <div>
        <p className="font-medium">{text.sound}</p>
        <p className="text-pretty text-sm text-muted-foreground">
          {text.soundHint}{" "}
          <button type="button" onClick={ring} className="-my-3 inline-flex min-h-11 cursor-pointer items-center font-medium text-brand underline underline-offset-4">
            {text.test}
          </button>
        </p>
      </div>
      <Switch
        checked={on}
        label={text.sound}
        onChange={() => {
          try {
            localStorage.setItem(SOUND_KEY, on ? "off" : "on");
            window.dispatchEvent(new Event(CHANGED));
          } catch {
            say(appText.notSaved);
          }
        }}
      />
    </div>
  );
}

/** Shows orders that came while the app is open, on every screen, and rings until the owner looks. */
export function OrderAlert() {
  const router = useRouter();
  const { state } = useStore();
  const sound = useSound();
  const [since, setSince] = useState(() => new Date().toISOString());
  const fresh = state.webOrders.filter((order) => order.status === "new" && order.at > since);
  const [latest] = fresh;
  const latestId = latest?.id;

  useEffect(() => {
    if (!latestId || !sound) return;
    ring();
    const timer = setInterval(ring, RING_AGAIN_MS);
    return () => clearInterval(timer);
  }, [latestId, sound]);

  const seen = () => setSince(new Date().toISOString());
  return (
    <div role="alert" className="pointer-events-none fixed inset-x-4 top-20 z-50 flex justify-center lg:top-6 print:hidden">
      {latest && (
        <div className="entry-in pointer-events-auto w-full max-w-md rounded-3xl bg-cobalt-950 p-5 text-white shadow-2xl ring-1 ring-white/25">
          <p className="flex items-center gap-2.5 font-medium text-sand-200">
            <BellRing className="size-5" aria-hidden="true" />
            {fresh.length === 1 ? text.alert : `${fresh.length} ${text.alerts}`}
          </p>
          <p className="wrap-anywhere mt-2 text-xl font-semibold tabular-nums">
            {latest.name}, {formatPaise(latest.total)}
          </p>
          <p className="text-sm text-white/80">
            {latest.number}, {text.ways[latest.way]}
          </p>
          <div className="mt-4 flex gap-3">
            <Button
              onClick={() => {
                seen();
                router.push(fresh.length === 1 ? orderPath(latest.id) : "/dashboard/orders");
              }}
              className="h-12 flex-1 bg-sand-200 text-base text-cobalt-950 hover:bg-sand-300"
            >
              {fresh.length === 1 ? text.see : text.seeAll}
            </Button>
            <Button variant="ghost" onClick={seen} className="h-12 px-6 text-base text-white hover:bg-white/10 hover:text-white">
              {text.later}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
