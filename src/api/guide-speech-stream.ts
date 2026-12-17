import type { DebugTurn } from './guide-debug'
import type { TurnTrace } from './conversation-records'
import type { LipPacket } from './guide-lip-sync'
import { readGuideStream, type GuideEvents } from '../guide-sdk/conversation'
export interface SpeechStreamListener {
  onLipSync?(segment: number, packet: LipPacket): void
  onMotionPlan?(cues: NonNullable<TurnTrace['motionPlan']>): void
  onText?(text: string, question?: string): void
  onTurn(turn: DebugTurn): void
  onAudio(clip: Blob, text?: string, packet?: boolean): void
  onAudioReset(): void
}
export function normalizeTurn(turn: DebugTurn): DebugTurn {
  return { ...turn, speechError: turn.trace?.analytics?.speechError ?? turn.speechError }
}

export function guideEvents(
  l: SpeechStreamListener
): GuideEvents<DebugTurn, NonNullable<TurnTrace['motionPlan']>[number], LipPacket> {
  return {
    lips: l.onLipSync,
    motionPlan: l.onMotionPlan,
    text: (text, q) => l.onText?.(text, q),
    turn: (t) => l.onTurn(normalizeTurn(t)),
    audio: (_, mime, bytes, text, packet) =>
      l.onAudio(new Blob([bytes], { type: mime }), text, packet),
    resetAudio: () => l.onAudioReset()
  }
}
export async function readSpeechStream(
  response: Response,
  id: string,
  listener: SpeechStreamListener,
  signal?: AbortSignal
) {
  signal?.throwIfAborted()
  return normalizeTurn(
    await readGuideStream(response, id, undefined, guideEvents(listener), signal)
  )
}
