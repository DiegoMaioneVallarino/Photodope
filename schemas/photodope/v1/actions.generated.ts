// Generated from the action registry. Do not edit.
// Preview contract only; numeric/string bounds require runtime validation.
export type ActionRequest = { protocolVersion: 1; requestId: string } & (
  | { action: "history.redo"; actionVersion: 1; payload: Record<string, never> }
  | { action: "history.undo"; actionVersion: 1; payload: Record<string, never> }
  | { action: "preview.layer.add"; actionVersion: 1; payload: Record<string, never> }
  | { action: "preview.layer.delete"; actionVersion: 1; payload: { "id": string } }
  | { action: "preview.layer.duplicate"; actionVersion: 1; payload: { "id": string } }
  | { action: "preview.layer.move"; actionVersion: 1; payload: { "id": string; "index": number } }
  | { action: "preview.layer.opacity.set"; actionVersion: 1; payload: { "id": string; "value": number } }
  | { action: "preview.layer.select"; actionVersion: 1; payload: { "id": string } }
  | { action: "preview.layer.transform.set"; actionVersion: 1; payload: { "id": string; "x": number; "y": number; "rotation": number; "scale": number } }
  | { action: "preview.layer.visibility.toggle"; actionVersion: 1; payload: { "id": string } }
  | { action: "preview.parameter.blend.set"; actionVersion: 1; payload: { "value": "Add" | "Normal" | "Multiply" | "Screen" } }
  | { action: "preview.parameter.detail.set"; actionVersion: 1; payload: { "value": number } }
  | { action: "preview.parameter.flow.set"; actionVersion: 1; payload: { "value": number } }
  | { action: "preview.parameter.pressure.set"; actionVersion: 1; payload: { "value": number } }
  | { action: "preview.parameter.shader.set"; actionVersion: 1; payload: { "value": boolean } }
  | { action: "preview.parameter.size.set"; actionVersion: 1; payload: { "value": number } }
  | { action: "preview.parameter.tilt.set"; actionVersion: 1; payload: { "value": number } }
  | { action: "preview.parameter.turbulence.set"; actionVersion: 1; payload: { "value": number } }
  | { action: "tool.select"; actionVersion: 1; payload: { "value": "Brush" | "Erase" | "Smudge" | "Warp" | "Transform" | "Paint" | "Parametric" | "Components" } }
  | { action: "viewport.zoom"; actionVersion: 1; payload: { "value": number } }
  | { action: "workspace.hints.toggle"; actionVersion: 1; payload: Record<string, never> }
  | { action: "workspace.open"; actionVersion: 1; payload: { "value": "canvas" | "dojo" | "pen" | "brush" | "components" | "shader" } }
);
export type ActionId = ActionRequest['action'];
export type ErrorCode = "invalid-envelope" | "unsupported-protocol" | "unknown-action" | "unsupported-action-version" | "invalid-payload" | "unavailable" | "unauthorized" | "conflict" | "internal-error";
export type ActionResponse =
  | { protocolVersion: 1; requestId: string; ok: true; result: { changed: boolean } }
  | { protocolVersion: 1; requestId: string | null; ok: false; error: { code: ErrorCode; message: string } };
