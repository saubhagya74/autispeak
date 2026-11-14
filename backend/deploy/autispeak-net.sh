#!/bin/sh
# Installed as /usr/local/sbin/autispeak-net.sh, run by autispeak-net.service at boot.
ip addr show dev eth0 | grep -q 10.0.0.10/ || ip addr add 10.0.0.10/24 dev eth0
for p in "80 8080" "443 8443"; do set -- $p
 iptables -t nat -C PREROUTING -d 10.0.0.10 -p tcp --dport $1 -j REDIRECT --to-ports $2 2>/dev/null || iptables -t nat -A PREROUTING -d 10.0.0.10 -p tcp --dport $1 -j REDIRECT --to-ports $2
done
