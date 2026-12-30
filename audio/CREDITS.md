# 음원 출처

## 배경음악

이 게임을 위해 새로 만든 곡이에요(`music/`, 이 저장소와 같은 MIT 라이선스). 악보와 만드는 코드는 `tools/music/`에 있어요.
악기 소리는 FluidR3 GM 사운드폰트(Frank Wen, MIT 라이선스)로 녹음했어요.

## 효과음

Kenney (www.kenney.nl), CC0(퍼블릭 도메인). 출처 표기는 의무가 아니지만 고마운 마음으로 적어 둬요. 게임에 맞게 MP3로 바꾸고 소리 크기를 맞췄어요.

| 파일 | 원래 소리 | 묶음 |
| --- | --- | --- |
| drop | drop_002 | Interface Sounds |
| pop | pluck_001 | Interface Sounds |
| sparkle | glass_002 | Interface Sounds |
| item | confirmation_003 | Interface Sounds |
| use | maximize_001 | Interface Sounds |
| click | click_001 | Interface Sounds |
| tick | tick_004 | Interface Sounds |
| go | confirmation_001 | Interface Sounds |
| beat | bong_001 | Interface Sounds |
| shield | glass_004 | Interface Sounds |
| hit | error_002 | Interface Sounds |
| thud | impact_soft_medium_000 | Impact Sounds |
| seed | impact_generic_light_000 | Impact Sounds |
| bomb | impact_punch_heavy_000 | Impact Sounds |
| attack | phaser_up_3 | Digital Audio |
| fever | power_up_2 | Digital Audio |
| special | zap_two_tone | Digital Audio |
| counter | pep_sound_3 | Digital Audio |
| win | jingles_NES12 | Music Jingles |
| lose | jingles_NES11 | Music Jingles |
| draw | jingles_NES13 | Music Jingles |
| record | jingles_NES09 | Music Jingles |
| turn | jingles_NES08 | Music Jingles |
| round | jingles_NES03 | Music Jingles |

mallet, bell(합체 음), theme0~7(과일 친구 주제음)과 `music/heat1.mp3`(긴장 타악기 층)는 이 게임을 위해 `tools/music/extra.py`로 만들었어요. 악기는 배경음악과 같은 FluidR3 GM(MIT)이에요.

stone(오목 착수), big(큰 과일 합체), deliver(배달), combo(콤보 단계), warn(위험), coop(협동 성공), dna(조합 성공)는 `tools/music/sfx.py`가 수식으로 만든 소리예요. 남의 음원을 쓰지 않았어요.

소리 크기는 `tools/music/mix.py`로 재요. 사람이 들어 본 값이 아니라 측정값이에요(2026-12-28, 20초짜리 가상 경기).

| 섞은 것 | 예전 | 지금(기본 음량) |
| --- | --- | --- |
| 배경음악만 | -22.1 LUFS | -22.1 LUFS |
| 효과음만 | -16.6 LUFS | -16.6 LUFS |
| 함께 | -16.4 LUFS, 최고 0.69 | -16.4 LUFS, 최고 0.69 |
| 효과음 18개가 한꺼번에 | 최고 1.12(찢어진 표본 24개) | 최고 0.95(0개) |
