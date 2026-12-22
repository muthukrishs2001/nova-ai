export const captureIntruderSnapshot = async () => {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return "";

    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
    const video = document.createElement("video");
    video.srcObject = stream;
    await video.play();

    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // கேமராவை உடனே ஆஃப் செய்தல்
    stream.getTracks().forEach((track) => track.stop());

    return canvas.toDataURL("image/jpeg", 0.6);
  } catch (err) {
    // கேமரா பர்மிஷன் இல்லையென்றால் அமைதியாக skip செய்யும்
    return "";
  }
};

