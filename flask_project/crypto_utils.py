import base64
import json
import os
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

_RAW_KEY = os.environ.get("AES_ENCRYPTION_KEY", "").strip()

if len(_RAW_KEY) == 64:
    try:
        _ACTIVE_KEY = bytes.fromhex(_RAW_KEY)
        KEY_SOURCE = "environment"
    except ValueError:
        _ACTIVE_KEY = os.urandom(32)
        KEY_SOURCE = "ephemeral-memory"
else:
    # Ephemeral runtime key if .env key is not yet set
    _ACTIVE_KEY = os.urandom(32)
    KEY_SOURCE = "ephemeral-memory"


def encrypt_field(plaintext: str) -> str:
    """Encrypt sensitive text using AES-256-GCM with a random 12-byte nonce."""
    aesgcm = AESGCM(_ACTIVE_KEY)
    nonce = os.urandom(12)
    ciphertext = aesgcm.encrypt(nonce, plaintext.encode("utf-8"), None)
    payload = {
        "alg": "AES-256-GCM",
        "nonce": base64.b64encode(nonce).decode("ascii"),
        "ciphertext": base64.b64encode(ciphertext).decode("ascii"),
    }
    return json.dumps(payload)


def decrypt_field(serialized_payload: str) -> str:
    """Decrypt and verify integrity of an AES-256-GCM encrypted JSON payload."""
    data = json.loads(serialized_payload)
    if data.get("alg") != "AES-256-GCM":
        raise ValueError("Unsupported encryption format")
    nonce = base64.b64decode(data["nonce"])
    ciphertext = base64.b64decode(data["ciphertext"])
    aesgcm = AESGCM(_ACTIVE_KEY)
    decrypted = aesgcm.decrypt(nonce, ciphertext, None)
    return decrypted.decode("utf-8")


def safe_decrypt(serialized_payload: str | None) -> str:
    if not serialized_payload:
        return ""
    try:
        return decrypt_field(serialized_payload)
    except Exception:
        return "[Encrypted with previous key]"
