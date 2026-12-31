import io
import json
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa

import ai


class AITest(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(ai, "store", Path(directory) / "ai.json"))
        self.enterContext(patch.object(ai, "settings", {"accounts": {}}))
        self.enterContext(patch.object(ai, "failures", []))
        self.enterContext(patch.object(ai, "pending", None))
        self.open = self.enterContext(patch("ai.urlopen"))
        key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        self.enterContext(patch.object(ai.keys, "get_signing_key_from_jwt")).return_value.key = key.public_key()
        url = ai.login({"pin": "012345"}, "localhost:8787")
        params = parse_qs(urlsplit(url).query)
        self.args = {"state": params["state"], "client_id": ["oaiapp_test"], "code": ["code"]}
        claims = {"iss": ai.issuer, "aud": "oaiapp_test", "sub": "one", "email": "one@example.org",
                  "exp": int(time.time()) + 3600, "nonce": params["nonce"][0]}
        self.tokens = {"access_token": "access", "refresh_token": "renew", "scope": ai.permission,
                       "expires_in": 3600, "id_token": jwt.encode(claims, key, algorithm="RS256")}

    def test_signed_in_display_asks_only_with_its_pin_and_retries_incomplete_answer(self):
        models = {"models": [{"visibility": "list", "slug": "available"}]}
        output = [{"type": "message", "content": [{"type": "output_text", "text": "Three"}]}]
        done = {"type": "response.completed", "response": {"output": output}}
        self.open.side_effect = [io.StringIO(json.dumps(self.tokens)), io.StringIO(json.dumps(models)),
                                 io.BytesIO(b'data: {"type":"response.incomplete"}\n'),
                                 io.BytesIO(b"data: " + json.dumps(done).encode() + b"\n")]
        self.assertEqual(ai.finish_login(self.args), "welcome")
        self.assertEqual(ai.finish_login(self.args), "expired")
        self.assertEqual(ai.store.stat().st_mode & 0o777, 0o600)
        self.assertNotIn("accounts", ai.status(False))
        body = {"question": "How many teaspoons in a tablespoon?", "pin": "012345"}
        with self.assertRaisesRegex(ValueError, "PIN"):
            ai.ask({**body, "pin": "654321"}, False)
        self.assertEqual(self.open.call_count, 2)
        with self.assertRaises(OSError):
            ai.ask(body, False)
        self.assertEqual(ai.ask(body, False), {"answer": "Three"})
        request = self.open.call_args.args[0]
        self.assertEqual(json.loads(request.data)["input"], [{"role": "user", "content": body["question"]}])
        self.assertNotIn(body["pin"].encode(), request.data)

    def test_identity_without_plan_permission_cannot_ask(self):
        self.open.return_value = io.StringIO(json.dumps({**self.tokens, "scope": "openid email"}))
        self.assertEqual(ai.finish_login(self.args), "limited")
        with self.assertRaisesRegex(ValueError, "Connect"):
            ai.ask({"question": "Hello?"}, True)
        self.open.assert_called_once()
        self.assertNotIn("refresh_token", ai.store.read_text())
