"use client";

import { PART_PHOTOS_BUCKET, partPhotoPath } from "@gb/db";
import { Button, Lightbox, useToast } from "@gb/ui";
import { Camera, ImageOff, ImagePlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { useConfirm } from "@/components/DialogProvider";
import { PART_LIMITS } from "@/lib/parts/catalog";
import { partPhotoName, photoBatchProblem } from "@/lib/parts/photos";
import type { PartPhoto } from "@/lib/parts/types";
import { createClient } from "@/lib/supabase/client";

const SIGNED_LINK_SECONDS = 3600;
const ACCEPT = PART_LIMITS.mediaTypes.join(",");

/** Whether this device reports a camera. */
function useHasCamera(): boolean {
  const [hasCamera, setHasCamera] = useState(false);
  useEffect(() => {
    let cancelled = false;
    navigator.mediaDevices
      ?.enumerateDevices?.()
      .then((devices) => {
        if (!cancelled) setHasCamera(devices.some((device) => device.kind === "videoinput"));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return hasCamera;
}

export interface PartPhotosProps {
  partId: string;
  partName: string;
  photos: PartPhoto[];
  /** Called with the photos after each upload or deletion. */
  onPhotosChange?: (photos: PartPhoto[]) => void;
}

/**
 * parts-inventory: Part Photo Upload, Part Photo Limits, Part Photo Gallery and Deletion,
 * Private Photo Storage. Files go from the browser to the private bucket; the part then
 * records their names in order. A failed record removes the new files again.
 */
export function PartPhotos({ partId, partName, photos: initial, onPhotosChange }: PartPhotosProps) {
  const t = useTranslations("parts.photos");
  const toast = useToast();
  const confirm = useConfirm();
  const hasCamera = useHasCamera();
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<PartPhoto[]>(initial);
  const [uploading, setUploading] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const full = photos.length >= PART_LIMITS.photos;
  const changed = useRef(onPhotosChange);
  changed.current = onPhotosChange;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    changed.current?.(photos);
  }, [photos]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    if (files.length === 0) return;
    const problem = photoBatchProblem(files, photos.length);
    if (problem) {
      toast.show({ type: "error", message: t(problem) });
      return;
    }
    setUploading(true);
    const supabase = createClient();
    const bucket = supabase.storage.from(PART_PHOTOS_BUCKET);
    const start = Date.now();
    const results = await Promise.all(
      files.map(async (file, index) => {
        const name = partPhotoName(file.type, start + index);
        const { error } = await bucket.upload(partPhotoPath(partId, name), file, {
          contentType: file.type,
          upsert: false,
        });
        return error ? null : name;
      }),
    );
    const added = results.filter((name): name is string => name !== null);
    let failed = added.length < files.length;
    if (added.length > 0) {
      const names = [...photos.map((photo) => photo.name), ...added];
      const { data, error } = await supabase
        .from("parts")
        .update({ photos: names })
        .eq("id", partId)
        .select("id");
      if (error || (data?.length ?? 0) !== 1) {
        failed = true;
        await bucket.remove(added.map((name) => partPhotoPath(partId, name))).catch(() => {});
      } else {
        const { data: signed } = await bucket.createSignedUrls(
          added.map((name) => partPhotoPath(partId, name)),
          SIGNED_LINK_SECONDS,
        );
        const links = new Map((signed ?? []).map((entry) => [entry.path, entry.signedUrl]));
        setPhotos((before) => [
          ...before,
          ...added.map((name) => ({ name, url: links.get(partPhotoPath(partId, name)) ?? null })),
        ]);
      }
    }
    setUploading(false);
    if (failed) toast.show({ type: "error", message: t("uploadFailed") });
  }

  async function remove(photo: PartPhoto) {
    const confirmed = await confirm({
      title: t("deleteTitle"),
      message: t("deleteMessage"),
      confirmLabel: t("deleteConfirm"),
      variant: "danger",
    });
    if (!confirmed) return;
    const supabase = createClient();
    const all = photos.map((other) => other.name);
    const record = async (names: string[]) => {
      const { data, error } = await supabase
        .from("parts")
        .update({ photos: names })
        .eq("id", partId)
        .select("id");
      return !error && (data?.length ?? 0) === 1;
    };
    // The part stops listing the photo first, so it never lists a missing file; if the
    // file cannot be removed, the part lists it again.
    let ok = await record(all.filter((name) => name !== photo.name));
    if (ok) {
      const path = partPhotoPath(partId, photo.name);
      const { data, error } = await supabase.storage.from(PART_PHOTOS_BUCKET).remove([path]);
      const gone = !error && (data ?? []).some((object) => object.name === path);
      if (!gone) {
        await record(all);
        ok = false;
      }
    }
    if (!ok) {
      toast.show({ type: "error", message: t("deleteFailed") });
      return;
    }
    setPhotos((before) => before.filter((other) => other.name !== photo.name));
  }

  const shown = viewing === null ? undefined : photos[viewing];

  return (
    <section aria-labelledby="part-photos-title" className="flex flex-col gap-3">
      <h2 id="part-photos-title" className="text-lg font-semibold text-fg">
        {t("title", { count: photos.length, max: PART_LIMITS.photos })}
      </h2>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          icon={<ImagePlus className="size-4" />}
          onClick={() => fileInput.current?.click()}
          disabled={uploading || full}
        >
          {uploading ? t("uploading") : t("add")}
        </Button>
        {hasCamera ? (
          <Button
            variant="secondary"
            icon={<Camera className="size-4" />}
            onClick={() => cameraInput.current?.click()}
            disabled={uploading || full}
          >
            {t("camera")}
          </Button>
        ) : null}
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          data-testid="part-photo-input"
          onChange={upload}
        />
        <input
          ref={cameraInput}
          type="file"
          accept={ACCEPT}
          capture="environment"
          hidden
          data-testid="part-camera-input"
          onChange={upload}
        />
      </div>

      {photos.length === 0 ? (
        <p className="text-sm text-fg-dim">{t("empty")}</p>
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((photo, index) => (
            <li key={photo.name} className="relative aspect-square">
              <button
                type="button"
                onClick={() => setViewing(index)}
                aria-label={t("open", { index: index + 1 })}
                disabled={!photo.url}
                className="flex size-full items-center justify-center overflow-hidden rounded-lg border border-line bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {photo.url ? (
                  // biome-ignore lint/performance/noImgElement: signed links to private storage
                  <img
                    src={photo.url}
                    alt={t("alt", { index: index + 1, name: partName })}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                ) : (
                  <ImageOff aria-hidden="true" className="size-6 text-fg-faint" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void remove(photo)}
                aria-label={t("delete", { index: index + 1 })}
                className="absolute top-1 right-1 inline-flex size-8 items-center justify-center rounded-full border border-line bg-panel text-fg shadow-panel hover:bg-danger hover:text-on-danger focus-visible:outline-2 focus-visible:outline-focus"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {shown?.url ? (
        <Lightbox
          open
          onOpenChange={(open) => !open && setViewing(null)}
          src={shown.url}
          alt={t("alt", { index: (viewing ?? 0) + 1, name: partName })}
          closeLabel={t("close")}
        />
      ) : null}
    </section>
  );
}
