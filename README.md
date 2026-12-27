<!-- FacilityManager v0.33.0 · Build 42 -->
<p align="center">
  <a href="https://bak2ya.github.io/fm/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/images/readme/cover-dark.jpg">
      <img width="100%" src="assets/images/readme/cover-light.jpg" alt="FacilityManager — 공간을 한눈에, 관리는 더 쉽게. 가상 강의동의 한 층을 입체로 보여 주는 시설관리 웹앱">
    </picture>
  </a>
</p>

<div align="center">

**[웹앱 실행 ↗](https://bak2ya.github.io/fm/)** · [피에니 아카데미 R8 체험](https://bak2ya.github.io/fm/academy/) · [공동 운영 예시](https://bak2ya.github.io/fm/team.html?demo) · [처음 시작하기](docs/GETTING_STARTED.md)

`v0.33.0 · Build 42` `실사용 검토판` `오프라인 지원`

</div>

학교와 기관의 **공간, 설비, 재산**을 한곳에서 관리하세요. 도면에서 강의실을 선택해 담당 부서와 설비를 확인하고, 현장에서 점검 결과를 기록할 수 있습니다. 도면이 없어도 엑셀 재산대장으로 조사를 시작할 수 있습니다.

![도면·재산대장·직접 등록에서 공간별 관리 업무로 이어지는 흐름](assets/images/readme/features.jpg)

## 업무 홈에서 현장까지

업무 홈에서 확인할 일과 재물조사 진행 상황을 살펴보세요. **홈 구성**에서 담당 업무에 맞게 순서를 바꾸고, **시설 예약**에서 사용 시간과 준비 상태를 확인하세요. 현장에서는 휴대폰으로 설비의 QR을 읽거나 이름을 검색해 점검 결과를 남길 수 있습니다.

<p align="center">
  <img width="72%" src="assets/images/readme/home.jpg" alt="체험 기관의 업무 홈과 재물조사 현황">
  <img width="25.5%" src="assets/images/readme/mobile.jpg" alt="모바일에서 예시 소화기를 선택한 점검 화면">
</p>

[시작 화면](https://bak2ya.github.io/fm/)을 아래로 넘기면 정보 연결, 업무 활용, 이용 안내가 차례로 열립니다. 마지막 화면 아래 **샘플 건물로 둘러보기**를 누르세요. 강의실 103을 선택하고 설비의 고장을 신고한 뒤 조치를 완료해 보세요. 체험 기록은 새로고침하면 초기화됩니다. 실제 기관 자료를 입력하지 마세요.

## 도면 한 장으로 공간 찾기

![PieniPlan에서 제작한 도면을 PPKG 파일로 내보내 FacilityManager에 연결하는 과정](assets/images/readme/exchange.jpg)

[PieniPlan](https://bak2ya.github.io/PieniPlan/)에서 만든 도면을 **기존 FACI 파일 열기 → PPKG 도면만 열기**로 열어 보세요. 아래는 같은 가상 강의동에서 **103 연구실**을 선택한 화면입니다.

| 2D · 평면에서 호실 찾기 | 3D · 주변 공간과 위치 확인 |
|:---:|:---:|
| [![평면도에서 선택한 103 연구실](assets/images/readme/plan.jpg)](assets/images/readme/plan.jpg) | [![입체 도면의 103 연구실과 위치 핀](assets/images/readme/model.jpg)](assets/images/readme/model.jpg) |

도면 형상은 PieniPlan에서 수정합니다. FacilityManager에서는 새 도면을 검토한 후 적용하고 공간별 관리 정보와 이력을 보관합니다. [도면과 시설 관리 안내 →](docs/USER_GUIDE.md)

## 우리 기관에 맞는 시작 방법

첫 화면에서 **더 알아보기**를 누르면 PieniPlan의 도면, Excel 재산대장, 직접 등록한 정보가 공간별 업무로 어떻게 이어지는지 볼 수 있습니다. [기관 개설 안내](docs/INSTALL.md#기관-공동-운영-연결)를 따라 개인 계정으로 비공개 시험도 가능합니다.

처음 관리 환경을 만드는 분은 **시설관리 개설하기**에서 기관 유형과 업무를 고르고, 추천 기능을 확인한 뒤 사용 방식을 선택하세요. 이미 기관에 초대받은 분은 **로그인하기**에서 시작하세요. [개설과 참여 안내](docs/GETTING_STARTED.md)

| 이렇게 쓰고 싶다면 | 시작 방법 | 데이터 보관 |
|---|---|---|
| 계정 없이 도면과 시설정보 관리 | [시설관리 개설하기 → 인터넷 없이 사용](docs/GETTING_STARTED.md#오프라인-문서-만들기) | 기기에 저장한 관리 문서 **FACI** |
| 한 명씩 일반 업무와 조사 기록 편집 | [Google Drive 직접 연결](docs/GITHUB_PAGES.md#내-google-프로젝트로-연결하기) | 본인 또는 기관의 Google 프로젝트와 Drive |
| 부서별 신청·승인과 권한 관리 | [기관 연결 준비](docs/INSTALL.md#기관-공동-운영-연결) | 기관에서 별도로 운영하는 서버 또는 Apps Script 환경 |

**Drive 직접 연결**에서는 파일 전체를 열람해도 되는 관리자끼리 한 번에 한 명씩 편집하세요. 도면과 FACI, 보안 금고는 자동으로 업로드되지 않습니다. 출입 암호는 일반 메모에 입력하지 마세요.

## 처음 참여할 때

처음 관리 환경을 만드는 분은 **시설관리 개설하기**, 기관에 참여하는 분은 **로그인하기**를 선택하세요. 기존 FACI 파일은 계정 없이 열 수 있습니다. [교직원 신고와 담당자 조치](docs/USER_GUIDE.md#교직원과-시설팀) · [예약 조회](https://bak2ya.github.io/fm/#/schedule) · [부서별 재물조사](docs/INVENTORY.md)

## 사용 안내

[첫 문서 만들기](docs/GETTING_STARTED.md) · [도면과 자산 관리](docs/USER_GUIDE.md) · [재물조사와 QR 점검](docs/INVENTORY.md) · [보안 자료와 백업](docs/SECURITY.md) · [기관 설정과 배포](docs/GITHUB_PAGES.md)

**[Build 42 변경 이력](CHANGELOG.md)** · [기관 설치와 공동 운영](docs/INSTALL.md) · [오프라인 조사](docs/INVENTORY.md#오프라인-배정과-회수) · [공간 · 계단 검토](docs/USER_GUIDE.md#공간과-계단-검토하기)에서 외부계단과 계단참을 미리 보고 도면 수정을 요청할 수 있습니다. 오프라인 사용 기기는 업데이트 후 **설정 → 오프라인 사용 준비**를 다시 실행하세요.

## 이용 조건

**사용은 영원히 무료.** 개인·기관·기업의 자체 사용과 수정, 설치·유지보수 대행은 무료입니다. 제품 또는 수정본의 유료 판매·납품과 유료 소프트웨어 서비스 제공은 사전 허가가 필요합니다. 외부 구성 요소에는 [각각의 이용 조건](docs/licenses/THIRD_PARTY_LICENSES.md)이 적용됩니다. 기관 업무 자료는 기관에서 소유하고 관리합니다.

---

<p align="center">Designed &amp; Developed by <strong>BAK2YA</strong>　·　<a href="https://github.com/Bak2ya">GitHub</a>　·　<a href="mailto:creative2ya@gmail.com">문의하기</a></p>
