import type { SummaryCards } from "@gb/db";
import { ImageResponse } from "next/og";
import { CardPicture, cardAt } from "./CardPicture";
import { pictureFonts } from "./fonts";
import { PICTURE } from "./layout";

/** A card as a PNG response, or null when the summary has no such card. */
export async function drawCard(
  cards: SummaryCards,
  index: number,
  workshop: string,
  headers: Record<string, string> = {},
): Promise<Response | null> {
  if (!cardAt(cards, index)) return null;
  const fonts = await pictureFonts();
  return new ImageResponse(
    <CardPicture cards={cards} index={index} workshop={workshop} fonts={fonts} />,
    { width: PICTURE.width, height: PICTURE.height, fonts: fonts.files, headers },
  );
}
