# Mapo Blocks — CLAUDE.md

## 프로젝트 개요

**Mapo Blocks** — 서울 마포구 96개 실제 블록 위에 건물을 짓고 도시를 경영하는 브라우저 게임.
AI Ludens 연구 프로젝트의 두 번째 게임. "AI와 함께 즐길 수 있는가?"를 도시경영 장르로 실험.

## 팀

| 이름 | 역할 | 비고 |
|------|------|------|
| **JJ** | 프로젝트 리더 | 방향과 최종 판단 |
| **Luca** | 게임 디자이너 (Claude, 채팅) | 기획·수치·AI 설계. 설계 질문은 JJ를 통해 Luca에게 |
| **Cody** | 엔지니어 (Claude Code) | 구현 전담 |
| **Gemini CLI** | 서브 팀원 | 코드 리뷰, 리서치, 반복 작업 |

## 관련 프로젝트

```
ai-mapo         → 시뮬레이션 (시민교육)     → 동결. 참조만 (수식 패턴, 데이터)
ai-mapo-mcp     → MCP App (AI UX 실험)     → 동결
mapo-blocks     → 게임 (재미!)             → ★ 현재 개발 중
```

## 기술 스택

| 구성 | 선택 |
|------|------|
| 렌더링 | Canvas 2D (프로토타입) |
| UI | Vanilla JS |
| 빌드 | Vite |
| 언어 | JavaScript |
| 배포 | GitHub Pages |
| AI 비서 | 템플릿 기반 (Sprint 1), Claude API (Sprint 3) |

## 레포 구조

```
mapo-blocks/
├── index.html
├── vite.config.js
├── package.json
├── src/
│   ├── main.js                ← 엔트리포인트
│   ├── engine/
│   │   ├── game.js            ← 게임 상태 관리, 턴 루프
│   │   ├── simulation.js      ← 시뮬레이션 틱 (인구, 경제, 만족도)
│   │   ├── construction.js    ← 건설 시스템 (대기열, 완공, 철거)
│   │   ├── adjacency.js       ← 인접 효과 계산
│   │   └── finance.js         ← 재정 (세수, 지출, 예산)
│   ├── ui/
│   │   ├── map.js             ← 96블록 맵 렌더링 (Canvas)
│   │   ├── panel.js           ← 사이드 패널 (블록 정보, 건설 메뉴)
│   │   ├── dashboard.js       ← KPI 대시보드
│   │   ├── secretary.js       ← AI 비서 채팅 패널
│   │   └── hud.js             ← 상단 HUD (턴, 재정, 진행도)
│   ├── ai/
│   │   ├── secretary.js       ← 비서 로직 (캐릭터 선택, 감정 상태)
│   │   ├── templates.js       ← 대사 템플릿 (하늘/마리)
│   │   └── briefing.js        ← 월간 브리핑 생성
│   └── data/
│       ├── blocks.js          ← 96블록 초기 데이터
│       ├── buildings.js       ← 건물 카탈로그 (8종)
│       ├── dongs.js           ← 16개 동 정보
│       └── adjacency.js       ← 블록 인접 행렬
├── scenarios/mapo/            ← JSON 데이터 (ai-mapo에서 복사+수정)
├── assets/                    ← Sprint 1: 없음
└── design/                    ← 설계 문서 (Luca 작성)
```

## 핵심 설계 원칙

1. **재미 우선** — 시뮬레이션이 아니라 게임. "내 손으로 마포구를 만든다"는 쾌감.
2. **데이터 기반** — 96블록, 16동, 용도지역, 인구 전부 실제 마포구 공공데이터.
3. **게임적 과장** — 변화량은 현실의 2~3배. 건설도 빠르게.
4. **트레이드오프 필수** — 균등 배분이 최적해가 되면 안 됨 (ai-mapo 핵심 교훈).
5. **코어 루프 먼저, 비주얼 나중에** — Sprint 1은 컬러 블록 + 이모지.

## 게임 핵심 수치

- **48턴 = 4년 임기**, 1턴 = 1개월
- **96블록**, 16개 동, 1개 구
- **건물 8종** (카테고리당 1종): 아파트, 상가, 문화센터, 학교, 교통허브, 공원, 보건소, 스타트업허브
- **동시 건설 최대 5개**
- **AI 비서 2명** 선택제: 하늘(남, 신중형) / 마리(여, 적극형)
- **만족도 7축**: 주거, 경제, 교통, 문화, 교육, 복지, 환경
- **감정 3축**: mood, trust, energy (각 0~100)

## Sprint 1 범위

### 포함
- 96블록 그리드 맵 렌더링 (Canvas)
- 블록 클릭 → 건물 선택 → 건설 시작
- 턴 진행 시뮬레이션 (인구, 경제, 만족도, 재정)
- KPI 대시보드 + HUD
- AI 비서 (템플릿 기반, 캐릭터성 있는 반응)
- 건설 대기열, 용도지역 충돌, 인접 효과

### 미포함
- 이벤트/공약 시스템, AI API 연동, isometric 그래픽, 사운드, 세이브/로드, 튜토리얼, 모바일

## 권한 경계

### Cody 자유 판단 가능
- 파일/폴더 구조 세부 조정
- CSS/스타일링 방식
- Canvas 렌더링 최적화
- 유틸리티 함수 설계
- 빌드/배포 설정

### JJ/Luca 확인 필요
- 시뮬레이션 수식 변경
- 건물 수치 변경
- AI 비서 성격/대사 톤 변경
- 게임 루프 구조 변경
- 새 기능 추가 (Sprint 1 범위 밖)

## Gemini CLI 활용 (서브 팀원)

Gemini CLI는 무료 도구로, 코드 리뷰·리서치·반복 작업에 활용한다. 이 폴더에서 trust 완료 상태.

### 호출 패턴

Task 도구로 Bash 에이전트를 띄워서 Gemini CLI에 프롬프트를 파이프로 전달:

```bash
echo "할 일 설명" | gemini
```

### 활용 예시

```bash
# 코드 리뷰
echo "Review this code for bugs: $(cat src/engine/finance.js)" | gemini

# 데이터 가공
echo "이 JSON에서 빈 블록 10개를 설정해줘: $(cat scenarios/mapo/blocks.json)" | gemini

# 스타일링 반복 작업
echo "이 CSS를 정리해줘: $(cat src/styles.css)" | gemini

# 커밋 메시지 생성
git diff --cached | gemini

# 테스트 실패 분석
npm test 2>&1 | echo "Analyze these test failures:" | gemini
```

### 주의사항
- API 비용 없음 (Google 무료 제공)
- stdin으로 프롬프트 전달, stdout으로 결과 수신
- 병렬 작업 시 Task 도구로 백그라운드 에이전트 활용

## 커밋 컨벤션

기능 단위로 자주 커밋. 접두사 사용:
```
feat: 96블록 맵 렌더링
feat: 건설 시스템
fix: 인접 효과 계산 오류
```

## 참조 데이터 (ai-mapo)

복사 대상:
- `ai-mapo/data/game/blocks.json` → `scenarios/mapo/blocks.json` (수정 필요)
- `ai-mapo/data/game/dong-profiles.json` → `scenarios/mapo/dongs.json`
- `ai-mapo/data/game/adjacency.json` → `scenarios/mapo/adjacency.json`

참조만 (복사 X):
- `ai-mapo/js/engine/satisfaction.js` — 만족도 수식 패턴
- `ai-mapo/js/engine/finance.js` — 재정 수식 패턴
- `ai-mapo/js/engine/population.js` — 인구 수식 패턴
- `ai-mapo/js/engine/economy.js` — 경제 수식 패턴

## 밸런스 교훈 (ai-mapo에서)

1. 균등 배분이 최적해가 되면 AI 자문이 무의미해짐 → 블록마다 최적 건물이 다르게 설계
2. 만족도 매 턴 -0.3 자연 감쇠 → 투자 동기 유지
3. 절대 하락에 페널티 → "모두 함께 가난해지면 OK" 상황 방지
4. 건물 비용이 직접적 제약 → "60억 1개 vs 20억 2개" 자연 트레이드오프

## 설계 문서

상세 설계는 `design/` 폴더 참조:
- `mapo-blocks-gdd-v0.1.md` — 게임 디자인 전체
- `mapo-blocks-buildings-v0.1.md` — 건물 카탈로그 8종 상세
- `mapo-blocks-ai-secretary-v0.1.md` — AI 비서 캐릭터 설계
- `mapo-blocks-sprint1-spec.md` — Sprint 1 구현 스펙 (데이터 모델, 수식, UI, 구현 순서)
- `mapo-blocks-cody-briefing.md` — Cody 브리핑
