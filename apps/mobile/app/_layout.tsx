import React from 'react';
import { Tabs } from 'expo-router';
import { View, Text } from 'react-native';

export default function AppLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: '#102D24', // Deep Emerald
        },
        headerTintColor: '#F4B942', // Gold
        headerTitleStyle: {
          fontWeight: '900',
        },
        tabBarStyle: {
          backgroundColor: '#102D24',
          borderTopColor: '#16A36A',
          height: 60,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarActiveTintColor: '#F4B942',
        tabBarInactiveTintColor: '#A7D4C3',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerTitle: 'CricketMitra',
        }}
      />
      <Tabs.Screen
        name="tournaments"
        options={{
          title: 'Tournaments',
          headerTitle: 'Tournaments',
        }}
      />
      <Tabs.Screen
        name="live"
        options={{
          title: 'Live Matches',
          headerTitle: 'Live Scorecards',
        }}
      />
      <Tabs.Screen
        name="scorer"
        options={{
          title: 'Scorer',
          headerTitle: 'Ground Scoring Console',
        }}
      />
      <Tabs.Screen
        name="rankings"
        options={{
          title: 'Rankings',
          headerTitle: 'Player Leaderboards',
        }}
      />
    </Tabs>
  );
}
