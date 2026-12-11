"use client";
import { useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track, type VideoTrack } from "livekit-client";
import { avatarOverlays, speakingAvatars } from "../../game/avatarOverlays";

type Signal = { id: string; speaking: boolean; camera?: VideoTrack };
function Bubble({ id, speaking, camera }: Signal) {
  const el = useRef<HTMLDivElement>(null),
    video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    avatarOverlays.set(id, el.current!);
    return () => {
      avatarOverlays.delete(id);
    };
  }, [id]);
  useEffect(() => {
    if (!speaking) return;
    speakingAvatars.add(id);
    return () => {
      speakingAvatars.delete(id);
    };
  }, [id, speaking]);
  useEffect(() => {
    const v = video.current;
    if (!camera || !v) return;
    camera.attach(v);
    return () => {
      camera.detach(v);
    };
  }, [camera]);
  return (
    <div ref={el} className="avatarMedia" hidden>
      {camera && (
        <video
          ref={video}
          muted
          autoPlay
          playsInline
          aria-label="Participant camera"
        />
      )}
      {speaking && (
        <span className="voiceWave" role="img" aria-label="Speaking">
          <i />
          <i />
          <i />
        </span>
      )}
    </div>
  );
}
export function AvatarMedia({ room }: { room: Room }) {
  const [signals, setSignals] = useState<Signal[]>([]);
  useEffect(() => {
    function sync() {
      const next: Signal[] = [];
      for (const participant of [
        room.localParticipant,
        ...room.remoteParticipants.values(),
      ]) {
        const pub = participant.getTrackPublication(Track.Source.Camera);
        const camera = pub && !pub.isMuted ? pub.videoTrack : undefined;
        if (camera || participant.isSpeaking)
          next.push({
            id: participant.identity,
            speaking: participant.isSpeaking,
            camera,
          });
      }
      setSignals(next);
    }
    const events = [
      RoomEvent.ActiveSpeakersChanged,
      RoomEvent.TrackSubscribed,
      RoomEvent.TrackUnsubscribed,
      RoomEvent.LocalTrackPublished,
      RoomEvent.LocalTrackUnpublished,
      RoomEvent.TrackMuted,
      RoomEvent.TrackUnmuted,
      RoomEvent.ParticipantDisconnected,
      RoomEvent.Reconnected,
    ] as const;
    events.forEach((event) => room.on(event, sync));
    sync();
    return () => {
      events.forEach((event) => room.off(event, sync));
    };
  }, [room]);
  return (
    <>
      {signals.map((s) => (
        <Bubble key={s.id} {...s} />
      ))}
    </>
  );
}
