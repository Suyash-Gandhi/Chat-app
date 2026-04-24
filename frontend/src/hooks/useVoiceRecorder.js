import { useRef, useState } from "react";
import api from "../api";

export function useVoiceRecorder(onSend) {
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const mediaRef = useRef(null);
  const chunksRef = useRef([]);

  const start = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mr = new MediaRecorder(stream);
    chunksRef.current = [];
    mr.ondataavailable = (e) => chunksRef.current.push(e.data);
    mr.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
      setAudioBlob(blob);
      stream.getTracks().forEach((t) => t.stop());
    };
    mr.start();
    mediaRef.current = mr;
    setRecording(true);
  };

  const stop = () => {
    mediaRef.current?.stop();
    setRecording(false);
  };

  const send = async () => {
    if (!audioBlob) return;
    const form = new FormData();
    form.append("audio", audioBlob, "voice.webm");
    const { data } = await api.post("/api/upload/audio", form);
    onSend(data.audioUrl);
    setAudioBlob(null);
  };

  const cancel = () => setAudioBlob(null);

  return { recording, audioBlob, start, stop, send, cancel };
}
