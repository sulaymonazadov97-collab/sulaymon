# Anqara jangi reelsi: manba fayllar

- `index.html`: butun video sahnasi (tarixiy-video-uslublari dvigateli, `bazbattles-war-parchment` uslubi asosida)
- `audio/ovoz.mp3`: ElevenLabs, "Sarhad Siz - Narrator", Eleven v4
- `words.py`: so'z vaqtlaridan `data/subtitr.json` va `subtitr.srt` yasaydi
- `aralash.py`: ovoz, musiqa va effektlarni aralashtiradi (ovoz 0 soniyadan)
- `data/geo.json`: Natural Earth qirg'oqlari va historical-basemaps (1400-yil) hududlari, chegaralar taxminiy
- `fonts/`: Cinzel va Montserrat (SIL OFL)

Render: `node "$TV/core/build-film.mjs" reels/anqara-video --aspect 9:16 --fps 30 --voice-file reels/anqara-video/audio/ovoz.mp3 --out video.mp4`, so'ng `aralash.py` bergan WAV bilan tovush almashtiriladi.
