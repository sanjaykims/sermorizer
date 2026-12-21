# Sermorizer는 이렇게 작동합니다

> **Sermorizer** = *sermon*(설교) + *summarize*(요약하다) + *-r*(~하는 이) —
> 설교를 요약해 주는 이라는 뜻입니다.

**English:** [ARCHITECTURE.md](ARCHITECTURE.md) — 파일과 경로까지 담은 자세한 그림이 있습니다.

실제 코드를 바탕으로 그린 그림입니다. 주일 설교에서 시작해 요약이 완성되기까지의 흐름을 한 장에 담았습니다.

![Sermorizer 작동 방식 한눈에 보기](architecture.ko.png)

**범례:** 회색은 내가 하는 일, 보라색은 앱이 하는 단계, 청록색은 외부 서비스(Claude, Supabase)입니다.

## 단계별 설명

- **설교** — 주일 예배의 설교에서 시작합니다.
- **녹음하기 · 손필기하기** — 내가 설교를 녹음하고, 들으면서 노트에 손으로 적습니다. 주보도 사진으로 찍어 둘 수 있습니다.
- **녹취록 만들기** — 녹음을 Clova Note로 텍스트(.txt)로 바꿉니다.
- **Sermorizer에 올리기** — 먼저 로그인합니다. 처음 실행할 때 패스코드를 정하고, 그 뒤로는 패스키(Face ID·지문)나 패스코드로 들어옵니다. 로그인 정보는 Supabase에 저장됩니다. 그다음 녹취록(.txt, 여러 개 가능), 필기 노트(사진·PDF), 주보 사진을 올리면 브라우저에서 먼저 정리합니다. 사진은 작게 줄이고, PDF는 페이지마다 이미지로 바꾸며, 녹취록 여러 개는 하나로 합칩니다.
- **교정** — 선택 사항입니다. Claude가 녹취록의 오타를 고치고, 실패하면 원문 그대로 진행합니다.
- **작성** — 녹취록이 12,000자 이하면 한 번에, 넘으면 나눠서 동시에 Claude Opus 5.5가 요약을 씁니다.
- **서버에서 마무리** — 나눠서 쓴 경우 하나로 합치고, 서식을 입히고, 태그 구조를 검사합니다.
- **저장 완료** — 앱을 닫아도 서버에서 끝까지 진행되고, 완성본은 Supabase에 저장됩니다.
- **푸시 알림 · 결과 보기** — 등록된 모든 기기에 알림이 가고, 미리보기·다운로드·영어·중국어 번역을 할 수 있습니다.

<details>
<summary>Mermaid 원본</summary>

```mermaid
flowchart TB
    sermon(["설교<br/>주일 예배"])
    rec["녹음하기<br/>내가 설교를 녹음"]
    note["손필기하기<br/>노트 · 주보 사진"]
    tx["녹취록 만들기<br/>녹음 → 텍스트 .txt<br/>Clova Note"]
    upload["Sermorizer에 올리기<br/>로그인 후<br/>브라우저에서 정리"]
    proof["교정 (선택)<br/>실패하면 원문 그대로 진행"]
    size{"녹취록 길이"}
    one["한 번에 작성<br/>12,000자 이하"]
    many["나눠서 동시 작성<br/>12,000자 초과"]
    claude[("Claude Opus 5.5<br/>교정 · 요약 작성")]
    finish["서버에서 마무리<br/>나눈 경우 하나로 합치고<br/>서식을 입히고 구조 검사"]
    save["저장 완료<br/>앱을 닫아도<br/>서버에서 끝까지"]
    db[("Supabase<br/>요약 · 로그인 정보")]
    push["푸시 알림<br/>등록된 모든 기기에"]
    view["결과 보기<br/>다운로드 · 영어 · 중국어"]

    sermon --> rec
    sermon --> note
    rec --> tx
    tx --> upload
    note --> upload
    upload --> proof --> size
    size --> one
    size --> many
    one <--> claude <--> many
    one --> finish
    many --> finish
    finish --> save --> db
    upload -. "로그인 정보" .-> db
    save --> push
    save --> view

    subgraph legend["범례"]
        direction LR
        lme["내가 하는 일"]
        la["앱의 단계"]
        lb[("외부 서비스")]
    end

    classDef me fill:#f1f1f1,stroke:#8a8a8a,color:#2b2b2b,stroke-width:1.5px
    classDef app fill:#efe9fb,stroke:#7c5cc4,color:#2b1d52,stroke-width:1.5px
    classDef ext fill:#e3f4f2,stroke:#2a8c80,color:#0f3d37,stroke-width:1.5px
    classDef choice fill:#f7f4fd,stroke:#7c5cc4,color:#2b1d52
    class sermon,rec,note,tx,lme me
    class upload,proof,one,many,finish,save,push,view,la app
    class claude,db,lb ext
    class size choice
    style legend fill:#ffffff,stroke:#cfcfcf
```

</details>
