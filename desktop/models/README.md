# Offline portrait models

The desktop reel analyzes a 320 × 180 image locally. YuNet locates faces and U²-Net produces a foreground mask. The renderer keeps results in memory for the lifetime of the cached artwork.

- [YuNet 2023mar](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) is stored as face.onnx. See YuNet-LICENSE.txt.
- [U²-Net small](https://github.com/xuebinqin/U-2-Net) is stored as [u2netp.onnx from rembg](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx). See U2Net-LICENSE.txt.
