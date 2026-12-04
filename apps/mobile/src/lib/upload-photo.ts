import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { absoluteUrl } from "./photos";
import { supabase } from "./supabase";

/** 긴 변 기준이 아니라 가로 1080px — 3:4 카드에서 고해상도 화면까지 충분하고, 장당 200~400KB */
const MAX_WIDTH = 1080;
const MAX_BYTES = 10 * 1024 * 1024; // 버킷 한도와 같음
export const MAX_PHOTOS = 6; // photos.position 0~5

/**
 * 사진 고르기 → 줄이기·JPEG 재인코딩 → 서명 URL 로 업로드 → photos 행 등록(검수 대기).
 * 다시 인코딩하면서 EXIF(촬영 위치·기기 정보)가 빠진다.
 * 등록 전에 실패하면 올라간 파일은 media-cleanup 이 하루 뒤 지운다.
 */
export async function pickAndUploadPhoto(userId: string, position: number): Promise<"uploaded" | "cancelled"> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [3, 4],
    quality: 1,
  });
  if (picked.canceled || !picked.assets[0]) return "cancelled";
  const asset = picked.assets[0];

  let ctx = ImageManipulator.manipulate(asset.uri);
  if (asset.width > MAX_WIDTH) ctx = ctx.resize({ width: MAX_WIDTH });
  const image = await (await ctx.renderAsync()).saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  const blob = await (await fetch(image.uri)).blob();
  if (blob.size > MAX_BYTES) throw new Error("photo_too_large");

  const { data, error } = await supabase.functions.invoke<{ uploadUrl: string; key: string }>("media-upload-url", {
    body: { kind: "photo", contentType: "image/jpeg" },
  });
  if (error || !data) throw error ?? new Error("upload_url_failed");

  const put = await fetch(absoluteUrl(data.uploadUrl), { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: blob });
  if (!put.ok) throw new Error(`upload_failed_${put.status}`);

  const { error: insertError } = await supabase.from("photos").insert({ user_id: userId, r2_key: data.key, position });
  if (insertError) throw insertError;
  return "uploaded";
}
