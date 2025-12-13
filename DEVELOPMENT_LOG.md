# 🚀 개발 및 리서치 과정

## 1. 초기 환경 설정 이슈
- **문제**: `npm init` 시 PowerShell 보안 오류 발생.
- **해결**: `Set-ExecutionPolicy RemoteSigned` 명령어로 권한 문제 해결.

## 2. 데이터베이스 설계
- Mongoose를 사용하여 `src`, `tgt`, `rate`, `date` 필드 설계.
- 중복 저장을 막기 위해 Upsert(없으면 생성, 있으면 수정) 방식 채택.

## 3. 트러블 슈팅 (Apollo Sandbox)
- **문제**: 로컬 서버 접속 시 `Unable to reach server` 에러.
- **해결**: 브라우저 CORS 보안 정책 문제임을 확인하고 연결 허용 처리.

## 4. 비즈니스 로직 구현
- `src`와 `tgt`가 같은 통화일 경우 환율을 강제로 1로 설정하는 로직 추가.

## 5. 추가 기능 구현 (Advanced Logic)
- **역방향 환율 자동 계산**:
  - `KRW -> USD` 데이터가 없더라도, 반대 방향인 `USD -> KRW` 데이터가 존재하면 역수(`1 / rate`)를 계산하여 반환하도록 구현함.
  - 최신 환율을 우선시하기 위해 `.sort({ date: -1 })`을 적용하여 가장 최근 날짜의 데이터를 참조하도록 함.