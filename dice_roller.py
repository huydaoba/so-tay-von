import json
import random
import sys
from datetime import datetime, timezone


def roll_three_dice() -> dict:
    """Gieo 3 xuc xac (Tai/Xiu 50/50 theo tong) kem moc giay ngau nhien 10-40."""
    dice = [random.randint(1, 6) for _ in range(3)]
    total = sum(dice)
    # 3-10 = Xiu (108/216 to hop = 50%), 11-18 = Tai (108/216 to hop = 50%)
    result_side = "tai" if total >= 11 else "xiu"
    side_label = "Tài" if result_side == "tai" else "Xỉu"
    entry_second = random.randint(10, 40)

    return {
        "dice": dice,
        "total": total,
        "side": result_side,
        "sideLabel": side_label,
        "entrySecond": entry_second,
        "entryLabel": f"vào lúc {entry_second}s",
        "isTriple": dice[0] == dice[1] == dice[2],
        "pythonVersion": sys.version.split()[0],
        "rolledAt": datetime.now(timezone.utc).isoformat(),
    }


if __name__ == "__main__":
    print(json.dumps(roll_three_dice(), ensure_ascii=False))
