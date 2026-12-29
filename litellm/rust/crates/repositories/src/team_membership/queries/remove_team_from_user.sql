UPDATE "LiteLLM_UserTable"
SET teams = array_remove(teams, $2),
    updated_at = LOCALTIMESTAMP
WHERE user_id = $1
  AND $2 = ANY (teams)
