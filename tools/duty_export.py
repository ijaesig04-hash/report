# 조·석회 보고(meeting.html)가 읽는 작은 근무표 파일 duty.json 만들기
# index.html(10MB)을 폰에서 매번 받지 않도록 근무표(DUTY)만 뽑는다. index.html을 커밋할 때 verify.py가 자동으로 실행한다.
# 직접 실행: python3 tools/duty_export.py
import json, os, re

def export(html, root):
    """근무표가 바뀌었으면 duty.json을 새로 쓰고 True"""
    i, j = html.find("/*DUTY_START*/"), html.find("/*DUTY_END*/")
    if i < 0 or j < 0:
        raise ValueError("index.html에서 근무표(DUTY)를 찾지 못했습니다")
    found = re.findall(r'"(\d{4}-\d{2})":(\[\[.*?\]\])', html[i:j], re.S)
    if not found:
        raise ValueError("근무표(DUTY)의 월별 자료를 읽지 못했습니다")
    months = {m: json.loads(rows) for m, rows in sorted(found)[-3:]}   # 최근 3개월치만
    text = json.dumps({"months": months}, ensure_ascii=False, separators=(",", ":")).replace('],["', '],\n["') + "\n"
    path = os.path.join(root, "duty.json")
    if os.path.exists(path) and open(path, encoding="utf-8").read() == text:
        return False
    open(path, "w", encoding="utf-8").write(text)
    return True

if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    changed = export(open(os.path.join(root, "index.html"), encoding="utf-8").read(), root)
    print("duty.json 갱신" if changed else "duty.json 변경 없음")
