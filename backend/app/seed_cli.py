"""`npm run seed`: resets the database to the sample data, after asking."""

import sys

from app.db import db_path, make_engine
from app.seed import reset_database


def main(argv: list[str]) -> int:
    path = db_path()
    if "--yes" not in argv:
        print(f"This deletes every ticket and change in {path} and puts back the sample data.")
        try:
            answer = input("Reset the database? Type yes to continue: ")
        except EOFError:
            answer = ""
        if answer.strip().lower() not in ("y", "yes"):
            print("Nothing changed.")
            return 1
    engine = make_engine(path)
    ctx = reset_database(engine)
    engine.dispose()
    print(f"Done. The database has the sample data again: {len(ctx.data.get('ticket_ids', []))} tickets.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
