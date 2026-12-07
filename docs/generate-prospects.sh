#!/bin/bash

echo "Company / Name,Category,Direct Email,Phone,Target Neighborhood,Status,Outreach Stage" > docs/prospect-pipeline.csv

cities=("Pasadena" "Los Angeles" "Long Beach" "Altadena" "Glendale")

for i in $(seq 1 100); do
    city=${cities[$(( (i-1) % 5 ))]}
    id=$(printf "%03d" "$i")

    if [ "$i" -le 50 ]; then
        category="Realtor (Boutique)"
        name="Demo Realtor $id"
    elif [ "$i" -le 70 ]; then
        category="Mortgage Originator"
        name="Demo Mortgage Group $id"
    elif [ "$i" -le 80 ]; then
        category="Title Company"
        name="Demo Title Services $id"
    elif [ "$i" -le 90 ]; then
        category="Insurance Provider"
        name="Demo Insurance Group $id"
    else
        category="Home Inspection"
        name="Demo Inspection Services $id"
    fi

    echo "$name,$category,prospect$id@example.com,626-555-01$(printf '%02d' "$((i-1))"),$city,Prospect,Not Contacted" >> docs/prospect-pipeline.csv
done

echo "Created 100 simulated prospects."
