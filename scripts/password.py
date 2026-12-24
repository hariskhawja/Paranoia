from getpass import getpass

from argon2 import PasswordHasher

password = getpass("New owner password (16+ characters): ")
if len(password) < 16 or password != getpass("Confirm: "):
    raise SystemExit("Password too short or confirmation did not match.")

print(PasswordHasher().hash(password))
