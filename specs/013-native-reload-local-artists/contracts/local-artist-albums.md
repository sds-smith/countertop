# Local Artist Albums API Contract

## `GET /api/local/artists/{artist_id}/albums`

Return the normalized albums associated with one Local Library artist.

### Path parameter

| Name | Type | Validation |
| --- | --- | --- |
| `artist_id` | string | Must match `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$` |

### Success: `200 OK`

```json
{
  "items": [
    {
      "id": "album-1",
      "kind": "album",
      "name": "Blue",
      "subtitle": "Joni Mitchell",
      "image": "/art/local/cover-1"
    }
  ]
}
```

`items` may be an empty array. Values must use existing local browse
normalization: no upstream URLs, secrets, stream URLs, or unvalidated artwork
paths.

### Errors

| Status | Body | Condition |
| --- | --- | --- |
| `422` | `{"detail":"Invalid local request"}` | Invalid artist ID |
| `503` | `{"detail":"Local library unavailable"}` | Subsonic/cache service failure |

The route performs no transport or playback action and does not alter search,
health, source identity, or existing collection endpoints.
