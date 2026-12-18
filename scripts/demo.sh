#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
base=http://127.0.0.1:8080
curl -fsS --retry 20 --retry-delay 3 --retry-all-errors --max-time 5 "$base/health" >/dev/null
code=$(curl -sS -o /dev/null -w '%{http_code}' "$base/api/fights")
[ "$code" = 401 ] || { echo "Expected 401, got $code"; exit 1; }
password=$(sed -n 's/^ADMIN_PASSWORD=//p' .env)
token=$(printf '%s' "$password" | jq -Rs '{email:"admin@fightclub.com", password:.}' |
    curl -fsS -H 'Content-Type: application/json' --data-binary @- "$base/api/auth/login" |
    jq -er '.accessToken | strings | select(length > 0)')
api() {
    printf 'Authorization: Bearer %s\n' "$token" |
        curl -fsS -H @- -H 'Content-Type: application/json' "$@"
}
boxer() {
    api "$base/api/boxers" -d "{\"firstName\":\"$1\",\"lastName\":\"Demo\",\"birthDate\":\"1999-02-01T00:00:00Z\",\"weight\":75}" | jq -er .id
}
echo 'Creating two fictional boxers'
a=$(boxer Alex)
b=$(boxer Sam)
payload=$(jq -nc --arg a "$a" --arg b "$b" '{boxerAId:$a,boxerBId:$b,rounds:3,fightDate:((now+86400)|todateiso8601)}')
echo 'Scheduling a three-round bout'
id=$(api "$base/api/fights" -d "$payload" | jq -er .id)
url="$base/api/fights/$id"
echo "Simulating $id"
api -X POST "$url/execute" >/dev/null
result=$(api "$url")
printf '%s\n' "$result" | jq -e --arg a "$a" --arg b "$b" '
    select(.status == 3 and .fightDate != null and .actualRounds == 3 and (.rounds|length) == 3
        and (.winnerId == $a or .winnerId == $b or .winnerId == null)
        and .totalScoreA == ([.rounds[].scoreA]|add)
        and .totalScoreB == ([.rounds[].scoreB]|add)) |
    {id, winnerId, totalScoreA, totalScoreB, rounds:(.rounds|sort_by(.number))}'
code=$(printf 'Authorization: Bearer %s\n' "$token" | curl -sS -H @- -X POST -o /dev/null -w '%{http_code}' "$url/execute")
[ "$code" = 400 ] || { echo "Expected replay rejection, got $code"; exit 1; }
for fighter in "$a" "$b"; do
    api "$base/api/boxers/$fighter" | jq -e 'select(.wins+.losses+.draws == 1) | {fullName,eloRating,wins,losses,draws}'
done
