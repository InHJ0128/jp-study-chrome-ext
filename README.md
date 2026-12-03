# JP & EN Study Helper (`jp-study-chrome-ext`)

개인 리눅스 서버(FastAPI + CTranslate2 INT8 NLLB-200)와 크롬 확장 프로그램을 연동한 **24시간 일본어·영어 웹 학습 도우미**입니다.

## 주요 기능
- **드래그 즉시 번역**: 선택한 문장 바로 아래에 고정되는 팝업 제공
- **학습 모드 UI**: 요미가나 ON/OFF(일본어), 전체 뜻 ON/OFF 및 클릭 확인
- **로컬 단어장 연동**: 팝업 내 단어 더블클릭으로 저장/제거 (`chrome.storage.local`)
- **오프라인 일본어 사전**: `fugashi` 형태소 분석(원형·품사 추출) + `JMdict` 다중 사전 뜻 제공

## 폴더 구조
```text
jp-study-chrome-ext/
├── README.md
├── .gitignore
├── server/
│   ├── server.py           # 일본어 + 영어 통합 FastAPI 서버
│   └── requirements.txt    # 파이썬 패키지 목록
├── chrome-ext-jp/          # 일본어 크롬 확장 프로그램
└── chrome-ext-en/          # 영어 크롬 확장 프로그램
```
---

##  다운로드 (Clone)
```bash
git clone [https://github.com/InHJ0128/jp-study-chrome-ext.git](https://github.com/InHJ0128/jp-study-chrome-ext.git)
cd jp-study-chrome-ext
```
