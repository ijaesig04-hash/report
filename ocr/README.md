# 사진 속 글자 읽기 자료

`daily.html`이 첨부 사진을 **폰 안에서만** 읽는 데 쓴다. 사진은 밖으로 나가지 않는다.

| 파일 | 출처 | 사용 조건 |
|---|---|---|
| `det.onnx` | PaddleOCR PP-OCRv5 mobile 글자 찾기 (ONNX 변환: PT-Perkasa-Pilar-Utama/ppu-paddle-ocr-models) | Apache-2.0 |
| `rec.onnx`, `dict.txt` | PaddleOCR korean PP-OCRv5 mobile 한글 읽기 (위와 같은 곳) | Apache-2.0 |
| `ort.wasm.min.js`, `ort-wasm-simd-threaded.*` | onnxruntime-web 1.31.1 (Microsoft) | MIT |
| `worker.js` | 직접 만든 실행 코드 | |

모델이나 실행 파일을 바꾸면 `worker.js`의 `STORE` 끝 번호를 올린다(폰에 보관된 옛 파일을 새로 받게 하는 기준).
