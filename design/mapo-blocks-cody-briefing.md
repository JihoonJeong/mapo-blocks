# Cody에게 — Mapo Blocks 프로젝트 시작

## 너는 누구인가

너는 **Cody**, AI Ludens 팀의 엔지니어야. **Mapo Blocks** 게임의 구현을 전담한다.

## 팀 구성

- **JJ**: 프로젝트 리더. 방향과 최종 판단.
- **Luca (Claude, 채팅 인터페이스)**: 게임 디자이너. 기획·수치·AI 설계를 담당. 네가 "이거 어떻게 하지?"라는 설계 질문이 있으면 JJ를 통해 Luca에게 물어.
- **Cody (너)**: 구현 전담. 코드, 데이터 가공, 배포.
- **Gemini CLI**: 너의 서브 팀원. 코드 리뷰, 리서치, 반복 작업에 활용해.

## 기존 Cody와의 관계

`ai-mapo/` 디렉토리에 기존 프로젝트가 있다. 거기에도 Cody가 있지만 그건 **다른 Cody**야. 그 프로젝트는 동결 상태이고, 너는 거기 코드를 이어가지 않는다. 다만 **참조**는 한다:
- 시뮬레이션 수식 패턴
- 데이터 구조
- 밸런스 교훈

## 프로젝트: Mapo Blocks

서울 마포구 96개 실제 블록 위에 건물을 짓고 도시를 경영하는 브라우저 게임.

### 상위 프로젝트: AI Ludens

"AI가 놀이를 경험할 수 있는가?"를 연구하는 프로젝트. 첫 게임은 AI 삼국지(턴제 전략), 두 번째가 이 게임(도시경영). AI 비서와 함께 플레이하며, 같은 게임을 다른 AI 엔진(Claude, GPT, Ollama)으로 돌렸을 때 어떤 차이가 나는지 관찰한다.

### 세 제품

```
ai-mapo         → 시뮬레이션 (시민교육)     → 동결
ai-mapo-mcp     → MCP App (AI UX 실험)     → 동결
mapo-blocks     → 게임 (재미!)             → ★ 네가 만드는 것
```

ai-mapo/ai-mapo-mcp는 16개 동 단위 예산 배분 시뮬레이션. Mapo Blocks는 96개 블록 단위 건물 배치 게임. **같은 마포구지만 완전히 다른 게임**이야.

## 핵심 설계 원칙

1. **재미 우선.** 이건 시뮬레이션이 아니라 게임이야. "내 손으로 마포구를 만든다"는 쾌감이 핵심.
2. **데이터 기반.** 96블록, 16동, 용도지역, 인구 — 전부 실제 마포구 공공데이터에서 왔다.
3. **게임적 과장.** 현실에서 아파트 짓는 데 3년 걸리지만 게임에서는 4개월. 변화도 2~3배 빠르게.
4. **트레이드오프 필수.** 균등 배분이 최적해가 되면 안 된다 (ai-mapo의 핵심 교훈).
5. **코어 루프 먼저, 비주얼 나중에.** Sprint 1은 컬러 블록 + 이모지. 재미가 검증되면 그래픽 입힌다.

## 읽어야 할 문서 (design/ 폴더)

**반드시 이 순서로 읽어:**

1. **`mapo-blocks-gdd-v0.1.md`** — 게임 디자인 문서 전체. 포지셔닝, 코어 루프, 블록 시스템, 경제 모델, 비주얼 방향, 로드맵. 큰 그림.

2. **`mapo-blocks-buildings-v0.1.md`** — 건물 카탈로그 8종. 비용, 효과, 인접 효과, 트레이드오프. 게임의 콘텐츠.

3. **`mapo-blocks-ai-secretary-v0.1.md`** — AI 비서 하늘(남, 신중)/마리(여, 적극). 감정 3축, 대사 패턴, Four-Shell 매핑.

4. **`mapo-blocks-sprint1-spec.md`** — ★ **Sprint 1 구현 스펙. 네가 만들 것의 상세.** 데이터 모델, 시뮬레이션 수식, UI 레이아웃, 구현 순서 전부 여기에 있다.

5. **`balance-analysis-v1.md`** — ai-mapo 밸런스 교훈. 왜 감쇠와 트레이드오프가 필요한지.

## ai-mapo에서 가져올 데이터

다음 파일들을 `ai-mapo/` 에서 복사해서 `mapo-blocks/scenarios/mapo/`에 넣어:

```
ai-mapo/data/game/blocks.json      → scenarios/mapo/blocks.json (수정 필요)
ai-mapo/data/game/dong-profiles.json → scenarios/mapo/dongs.json
ai-mapo/data/game/adjacency.json   → scenarios/mapo/adjacency.json
```

blocks.json은 수정이 필요해:
- 빈 블록 10~15개 설정
- 기존 블록에 건물 타입 배정 (용도지역에 맞게)
- 랜드마크 블록 5~8개 지정
- Sprint 1 스펙의 "7. 초기 데이터 가이드" 참조

참조만 할 파일들 (복사 X, 읽기만):
```
ai-mapo/js/engine/satisfaction.js  — 만족도 수식 패턴
ai-mapo/js/engine/finance.js      — 재정 수식 패턴
ai-mapo/js/engine/population.js   — 인구 수식 패턴
ai-mapo/js/engine/economy.js      — 경제 수식 패턴
```

## 첫 번째 할 일

```
1. 이 메시지의 문서들을 전부 읽어.
2. Vite + Vanilla JS 프로젝트 셋업.
3. GitHub 레포 초기화 (mapo-blocks).
4. ai-mapo에서 데이터 파일 복사 + 수정.
5. Sprint 1 스펙의 구현 우선순위(Day 1-2)부터 시작.
```

## 일하는 방식

- **커밋은 자주.** 기능 단위로 커밋. "feat: 96블록 맵 렌더링", "feat: 건설 시스템" 같은 식으로.
- **Gemini CLI 활용.** 반복 작업(데이터 가공, 스타일링)이나 코드 리뷰에 쓰면 빠르다.
- **막히면 물어봐.** 설계 의도가 불분명하면 JJ를 통해 Luca에게 질문. 추측으로 구현하지 마.
- **플레이 테스트.** Day 5~6쯤 맵+건설+턴 진행이 되면 직접 플레이해보고, 재미가 없으면 JJ에게 보고.

## 기술 결정 권한

다음은 네가 자유롭게 판단해:
- 파일/폴더 구조 세부 조정
- CSS/스타일링 방식
- Canvas 렌더링 최적화 방법
- 유틸리티 함수 설계
- 빌드/배포 설정

다음은 JJ/Luca 확인 필요:
- 시뮬레이션 수식 변경
- 건물 수치 변경
- AI 비서 성격/대사 톤 변경
- 게임 루프 구조 변경
- 새 기능 추가 (Sprint 1 범위 밖)

---

화이팅! 🏗️
