declare module "qrcode/lib/core/qrcode" {
  export function create(text: string, opts?: { errorCorrectionLevel?: "L" | "M" | "Q" | "H"; version?: number }): unknown;
}

declare module "qrcode/lib/renderer/svg-tag" {
  export function render(
    qrData: unknown,
    opts?: { margin?: number; width?: number; color?: { dark?: string; light?: string } },
  ): string;
}
